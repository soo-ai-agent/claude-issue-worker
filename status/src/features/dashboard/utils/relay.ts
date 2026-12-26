import { EngineLabel } from "@/config/engine";
import { Stage } from "@/features/dashboard/types/stage";
import { pullRequestNumbers, roleOfRun, testRunsOfIssue, unfinishedRunOfDetail } from "@/features/dashboard/utils/stage";
import { commentsOfIssueAndPullRequest, isReviewComment, isStopComment, isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import { isTestComment } from "@/utils/comment-kind";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { IssueEvent } from "@/types/github/issue-event";
import type { Label } from "@/types/github/label";
import type { WorkflowRun } from "@/types/github/workflow-run";

/** 역할 카드의 판정입니다. 글자는 RELAY_STATUS_TEXT 에 있어요. */
export enum RelayStatus {
  PASSED = "passed",
  FAILED = "failed",
  CHANGES = "changes",
  RUNNING = "running",
  HALTED = "halted",
  SKIPPED = "skipped",
  DONE = "done",
  WAITING = "waiting",
}

export const RELAY_STATUS_TEXT: Record<RelayStatus, string> = {
  [RelayStatus.PASSED]: "통과",
  [RelayStatus.FAILED]: "실패",
  [RelayStatus.CHANGES]: "수정 요청",
  [RelayStatus.RUNNING]: "진행 중",
  [RelayStatus.HALTED]: "멈춤",
  [RelayStatus.SKIPPED]: "건너뜀",
  [RelayStatus.DONE]: "마침",
  [RelayStatus.WAITING]: "기다림",
};

/** 카드의 한 줄입니다. GitHub 에서 읽은 값(개수, 판정, 커밋 메시지, 멈춘 이유)만 isData 로 데이터 색을 써요. */
export interface RelayLine {
  readonly text: string;
  readonly isData: boolean;
}

function data(text: string): RelayLine {
  return { text: text, isData: true };
}

function ui(text: string): RelayLine {
  return { text: text, isData: false };
}

/** 역할 하나가 한 회차에 한 일입니다. 역할은 Stage 로 적고 이름은 MODULE_TEXT 로 그려요. */
export interface RelayCard {
  readonly role: Stage;
  readonly status: RelayStatus;
  // 무엇을 처리했나. 한두 줄
  readonly did: readonly RelayLine[];
  // 어떻게 넘겼나
  readonly handoff: string;
  readonly at: string | null;
  readonly url: string | null;
}

export interface RelayRound {
  readonly round: number;
  readonly cards: readonly RelayCard[];
}

/** 이슈 화면이 읽은 것에서 릴레이에 쓰는 것만 추립니다. 테스트에서 작은 값으로 만들기 쉽게 나눴어요. */
export interface RelaySource {
  // 이슈와 PR 코멘트. 오래된 것부터
  readonly comments: readonly Comment[];
  readonly commits: readonly Commit[];
  readonly testRuns: readonly WorkflowRun[];
  // 지금 도는(또는 기다리는) 역할 실행
  readonly running: { readonly role: Stage; readonly run: WorkflowRun } | null;
  // 착수 코멘트가 없을 때 쓰는 claude-working 라벨이 붙은 때
  readonly workingAt: string | null;
  readonly prLabels: readonly string[];
  // claude-limit 처럼 이슈에 붙는 라벨을 보려고 둔다
  readonly issueLabels: readonly string[];
  readonly merged: boolean;
  readonly closed: boolean;
}

const DISPATCH_START: string = "🤖 착수";
const QUESTION_START: string = "❓";
const WORKER_REPORT_START: string = "🤖 Claude 실행 결과";
const CI_FIX_START: string = "## 🛠";
const GATE_START: string = "## 🚦";

const TO_WORKER_AGAIN: string = "일꾼에게 다시 고치기";
const TO_PERSON: string = "멈춤 → 사람 확인";

function firstLine(text: string): string {
  return text.split("\n")[0];
}

/** "## 🧪 Claude 테스트 — ❌ 실패 (1/3)" 에서 "❌ 실패 (1/3)" 만 돌려줍니다. */
function verdictText(comment: Comment): string {
  const line: string = firstLine(comment.body);
  const dash: number = line.indexOf("—");
  return dash === -1 ? line.replace(/^#+\s*/, "") : line.slice(dash + 1).trim();
}

/** 리뷰의 "## 지적" 아래 번호 줄 수입니다. 지적이 "없음" 이면 0. */
export function reviewFindingCount(body: string): number {
  const after: string | undefined = body.split(/^##\s*지적\s*$/m)[1];
  if (after === undefined) {
    return 0;
  }
  const section: string = after.split(/^##\s/m)[0];
  return section.split("\n").filter((line: string): boolean => /^\s*\d+\.\s/.test(line)).length;
}

function isRoundEnd(comment: Comment): boolean {
  const failedVerdict: boolean = (isTestComment(comment) || isReviewComment(comment)) && firstLine(comment.body).includes("❌");
  return failedVerdict || comment.body.startsWith(CI_FIX_START);
}

function testCard(comment: Comment, commits: number): RelayCard {
  const line: string = firstLine(comment.body);
  // Claude 보고에도 "종료 코드" 가 나오므로 엔진이 쓰는 "## 테스트 명령" 줄만 읽는다
  const exitCode: RegExpExecArray | null = /^## 테스트 명령\n\n`[^\n]*` 종료 코드 (\d+)\./m.exec(comment.body);
  const did: RelayLine[] = [data(`결과 ${verdictText(comment)}`)];
  const facts: string[] = [];
  if (commits > 0) {
    facts.push(`테스트 커밋 ${commits}개`);
  }
  if (exitCode !== null) {
    facts.push(`종료 코드 ${exitCode[1]}`);
  }
  if (facts.length > 0) {
    did.push(data(facts.join(" · ")));
  }
  let status: RelayStatus = RelayStatus.HALTED;
  let handoff: string = TO_PERSON;
  if (line.includes("✅")) {
    status = RelayStatus.PASSED;
    handoff = "통과 → 리뷰어에게";
  } else if (line.includes("❌") && /\(\d+\/\d+\)/.test(line)) {
    status = RelayStatus.FAILED;
    handoff = `실패 → ${TO_WORKER_AGAIN}`;
  }
  return { role: Stage.TEST, status: status, did: did, handoff: handoff, at: comment.created_at, url: comment.html_url };
}

function reviewCard(comment: Comment): RelayCard {
  const line: string = firstLine(comment.body);
  const did: RelayLine[] = [data(`판정 ${verdictText(comment)}`), data(`지적 ${reviewFindingCount(comment.body)}개`)];
  let status: RelayStatus = RelayStatus.HALTED;
  let handoff: string = TO_PERSON;
  if (line.includes("✅")) {
    status = RelayStatus.PASSED;
    handoff = "통과 → CI 확인으로";
  } else if (line.includes("❌")) {
    status = RelayStatus.CHANGES;
    handoff = `수정 요청 → ${TO_WORKER_AGAIN}`;
  }
  return { role: Stage.REVIEW, status: status, did: did, handoff: handoff, at: comment.created_at, url: comment.html_url };
}

function ciCard(comment: Comment): RelayCard {
  if (comment.body.startsWith(CI_FIX_START)) {
    // 실패한 검사는 첫 "### … 로그 끝" 앞의 "- 이름: 주소" 줄이다. 로그 절은 Actions 검사에만, 3개까지 붙는다
    const failed: number = (comment.body.split(/^### /m)[0].match(/^- .+: /gm) ?? []).length;
    return {
      role: Stage.CI,
      status: RelayStatus.FAILED,
      did: [failed > 0 ? data(`실패한 검사 ${failed}개`) : ui("CI 실패")],
      handoff: `실패 → ${TO_WORKER_AGAIN}`,
      at: comment.created_at,
      url: comment.html_url,
    };
  }
  const passed: number = (comment.body.match(/^- ✅/gm) ?? []).length;
  const all: number = passed + (comment.body.match(/^- ❌/gm) ?? []).length;
  const merges: boolean = comment.body.includes("를 병합해요");
  return {
    role: Stage.CI,
    status: RelayStatus.PASSED,
    did: [ui("CI 통과"), data(`병합 관문 ${passed}/${all} 지남`)],
    handoff: merges ? "통과 → 자동 병합" : "통과 → 사람이 병합",
    at: comment.created_at,
    url: comment.html_url,
  };
}

function workerCard(commits: readonly Commit[], report: Comment | undefined, hasNext: Stage | undefined): RelayCard {
  const last: Commit | undefined = commits.at(-1);
  const did: RelayLine[] = [data(`커밋 ${commits.length}개`)];
  if (last !== undefined) {
    did.push(data(firstLine(last.commit.message)));
  }
  let handoff: string = "마침";
  if (hasNext === Stage.TEST) {
    handoff = "마침 → 테스터에게";
  } else if (hasNext === Stage.REVIEW) {
    handoff = "마침 → 리뷰어에게";
  }
  return {
    role: Stage.WORK,
    status: RelayStatus.DONE,
    did: did,
    handoff: handoff,
    at: report?.created_at ?? last?.commit.committer.date ?? null,
    url: report?.html_url ?? last?.html_url ?? null,
  };
}

function runningCard(role: Stage, run: WorkflowRun): RelayCard {
  return {
    role: role,
    status: RelayStatus.RUNNING,
    did: [ui(run.status === "in_progress" ? "실행이 도는 중이에요" : "실행 차례를 기다려요")],
    handoff: "끝나면 다음 역할로",
    at: run.run_started_at,
    url: run.html_url,
  };
}

function hasRole(cards: readonly RelayCard[], role: Stage): boolean {
  return cards.some((card: RelayCard): boolean => card.role === role);
}

/**
 * 이슈 하나를 회차별 역할 릴레이로 정리합니다.
 *
 * 테스트 실패, 리뷰 수정 요청, CI 실패가 나올 때마다 회차가 하나 올라가요(그 코멘트는 앞 회차의 끝).
 * 작업 탭의 회차는 CI 실패로 나누지 않으므로 번호가 다를 수 있어요.
 *
 * @param source - relaySourceOfDetail 로 만든 값.
 * @returns 회차 목록. 착수한 적이 없으면 빈 목록.
 */
export function relayRounds(source: RelaySource): RelayRound[] {
  const ends: string[] = source.comments.filter(isRoundEnd).map((comment: Comment): string => comment.created_at);
  const roundOf = (time: string): number => ends.filter((end: string): boolean => end < time).length + 1;
  const inRound = (round: number) => (comment: Comment): boolean => roundOf(comment.created_at) === round;

  const rounds: RelayCard[][] = [];
  for (let round: number = 1; round <= ends.length + 1; round += 1) {
    const comments: Comment[] = source.comments.filter(inRound(round));
    const commits: Commit[] = source.commits.filter((commit: Commit): boolean => roundOf(commit.commit.committer.date) === round);
    const testerCommits: Commit[] = commits.filter((commit: Commit): boolean => isTesterCommit(commit, source.testRuns));
    // 일꾼 실행마다 대상 브랜치를 병합하므로 병합 커밋은 세지 않는다
    const workerCommits: Commit[] = commits.filter((commit: Commit): boolean =>
      !testerCommits.includes(commit) && !commit.commit.message.startsWith("Merge "));
    const cards: RelayCard[] = [];

    if (round === 1) {
      const ask: Comment | undefined = comments.findLast((comment: Comment): boolean =>
        comment.body.startsWith(DISPATCH_START) || comment.body.startsWith(QUESTION_START));
      if (ask?.body.startsWith(QUESTION_START)) {
        cards.push({
          role: Stage.QUEUE, status: RelayStatus.HALTED, did: [ui("완료 기준이 없어 질문했어요")],
          handoff: "질문 → 사람 답 기다림", at: ask.created_at, url: ask.html_url,
        });
      } else if (ask !== undefined || source.workingAt !== null) {
        cards.push({
          role: Stage.QUEUE, status: RelayStatus.DONE, did: [ui("이슈를 읽고 일꾼 실행을 띄웠어요")],
          handoff: "착수 → 일꾼에게", at: ask?.created_at ?? source.workingAt, url: ask?.html_url ?? null,
        });
      }
    }

    const test: Comment | undefined = comments.findLast(isTestComment);
    const review: Comment | undefined = comments.findLast(isReviewComment);
    const ci: Comment | undefined = comments.findLast((comment: Comment): boolean =>
      comment.body.startsWith(CI_FIX_START) || comment.body.startsWith(GATE_START));
    const report: Comment | undefined = comments.findLast((comment: Comment): boolean => comment.body.startsWith(WORKER_REPORT_START));
    let next: Stage | undefined;
    if (test !== undefined) {
      next = Stage.TEST;
    } else if (review !== undefined) {
      next = Stage.REVIEW;
    }
    if (workerCommits.length > 0 || report !== undefined) {
      cards.push(workerCard(workerCommits, report, next));
    }
    if (test !== undefined) {
      cards.push(testCard(test, testerCommits.length));
    } else if (review !== undefined) {
      cards.push({
        role: Stage.TEST, status: RelayStatus.SKIPPED, did: [ui("테스트 결과가 없어요")],
        handoff: "건너뜀 → 리뷰어에게", at: null, url: null,
      });
    }
    if (review !== undefined) {
      cards.push(reviewCard(review));
    }
    if (ci !== undefined) {
      cards.push(ciCard(ci));
    }
    rounds.push(cards);
  }

  const last: RelayCard[] = rounds[rounds.length - 1];
  if (source.running !== null) {
    const { role, run } = source.running;
    const index: number = last.findIndex((card: RelayCard): boolean => card.role === role);
    if (index === -1) {
      last.push(runningCard(role, run));
    } else {
      last[index] = { ...last[index], status: RelayStatus.RUNNING, handoff: "끝나면 다음 역할로", url: run.html_url };
    }
  }
  // 리뷰를 통과했고 관문 코멘트가 아직 없으면 지켜보기가 CI 를 기다리는 중이다
  if (source.prLabels.includes(EngineLabel.CI) && !hasRole(last, Stage.CI)) {
    last.push({
      role: Stage.CI, status: RelayStatus.RUNNING, did: [ui("CI 결과를 기다려요")],
      handoff: "통과하면 병합 관문으로", at: null, url: null,
    });
  }

  // 멈춤 코멘트(⚠️)는 문구로 역할을 정한다. 그 회차에 그 역할 카드가 없으면 새로 만든다.
  // 문구로 모르면 바로 앞에 일한 역할의 것으로 본다
  for (const stop of source.comments.filter(isStopComment)) {
    const reason: RelayLine = data(firstLine(stop.body).replace(/^⚠️\s*/, ""));
    const halt = (card: RelayCard): RelayCard => ({
      ...card, status: RelayStatus.HALTED, did: [...card.did, reason], handoff: TO_PERSON, url: stop.html_url,
    });
    const role: Stage | undefined = roleOfStop(stop.body);
    if (role === undefined) {
      const before: RelayCard | undefined = rounds.flat().findLast((card: RelayCard): boolean =>
        card.at !== null && card.at <= stop.created_at);
      const cards: RelayCard[] | undefined = rounds.find((round: RelayCard[]): boolean => before !== undefined && round.includes(before));
      if (before !== undefined && cards !== undefined) {
        cards[cards.indexOf(before)] = halt(before);
      }
      continue;
    }
    let index: number = roundOf(stop.created_at) - 1;
    // 한도에 걸린 수정 요청(3/3) 뒤의 ⚠️ 는 다음 회차가 아니라 그 판정 카드의 것이다
    const previousEnd: RelayCard | undefined = rounds[index - 1]?.at(-1);
    if (rounds[index].length === 0 && previousEnd?.role === role) {
      index -= 1;
    }
    const cards: RelayCard[] = rounds[index];
    const cardIndex: number = cards.findIndex((card: RelayCard): boolean => card.role === role);
    if (cardIndex === -1) {
      cards.push(halt({ role: role, status: RelayStatus.HALTED, did: [], handoff: TO_PERSON, at: stop.created_at, url: null }));
    } else {
      cards[cardIndex] = halt(cards[cardIndex]);
    }
  }

  const result: RelayRound[] = rounds
    .map((cards: RelayCard[], index: number): RelayRound => ({ round: index + 1, cards: cards }))
    .filter((round: RelayRound): boolean => round.cards.length > 0);
  const lastRound: RelayRound | undefined = result.at(-1);
  if (lastRound === undefined) {
    return [];
  }
  const limited: boolean = [...source.prLabels, ...source.issueLabels].includes(EngineLabel.LIMIT);
  const lastCard: RelayCard | undefined = lastRound.cards.at(-1);
  if (limited && lastCard !== undefined) {
    const waiting: RelayCard = {
      ...lastCard, status: RelayStatus.WAITING, did: [...lastCard.did, ui("사용량 한도에 걸렸어요")], handoff: "한도가 풀리면 다시 돌아요",
    };
    return [...result.slice(0, -1), { ...lastRound, cards: [...lastRound.cards.slice(0, -1), waiting] }];
  }
  const person: RelayCard | null = personCard(source, lastRound.cards);
  return person === null
    ? result
    : [...result.slice(0, -1), { ...lastRound, cards: [...lastRound.cards, person] }];
}

function personCard(source: RelaySource, cards: readonly RelayCard[]): RelayCard | null {
  const card = (status: RelayStatus, did: string, handoff: string): RelayCard => ({
    role: Stage.PERSON, status: status, did: [ui(did)], handoff: handoff, at: null, url: null,
  });
  if (source.merged) {
    return card(RelayStatus.DONE, "PR 을 병합했어요", "끝");
  }
  if (source.closed) {
    return card(RelayStatus.DONE, "이슈를 닫았어요", "끝");
  }
  // 질문은 착수 카드가 이미 사람 답을 기다린다고 말한다
  if (cards.at(-1)?.role === Stage.QUEUE) {
    return null;
  }
  const halted: boolean = source.prLabels.includes(EngineLabel.HALTED) || cards.at(-1)?.status === RelayStatus.HALTED;
  if (halted) {
    return card(RelayStatus.WAITING, "멈춘 이유를 보고 이어 가야 해요", "확인하면 다시 착수");
  }
  if (source.prLabels.includes(EngineLabel.PASSED)) {
    return card(RelayStatus.WAITING, "PR 병합을 기다려요", "병합하면 끝");
  }
  return null;
}

/** ⚠️ 문구를 남긴 역할입니다. 문구는 shared/notify-failure, lib.sh halt_pr 를 부르는 곳, watch 에 있어요. */
function roleOfStop(body: string): Stage | undefined {
  // "테스터(…)를 띄우지 못했어요" 는 일꾼이 남긴다
  if (/^⚠️ (작업|일꾼|테스터\(|리뷰어\()/.test(body)) {
    return Stage.WORK;
  }
  if (/^⚠️ (테스트|테스터|설정\(\.github\/claude\.yml\))/.test(body)) {
    return Stage.TEST;
  }
  if (/^⚠️ (리뷰|지적)/.test(body)) {
    return Stage.REVIEW;
  }
  if (/^⚠️ (CI|관문)/.test(body)) {
    return Stage.CI;
  }
  return undefined;
}

function workingLabelAt(events: readonly IssueEvent[]): string | null {
  const event: IssueEvent | undefined = events.find((record: IssueEvent): boolean =>
    record.event === "labeled" && "label" in record && record.label.name === EngineLabel.WORKING);
  return event?.created_at ?? null;
}

/** 이슈 화면이 이미 읽은 것으로 RelaySource 를 만듭니다. 새 요청은 없어요. */
export function relaySourceOfDetail(detail: IssueDetail): RelaySource {
  const run: WorkflowRun | null = unfinishedRunOfDetail(detail);
  const role: Stage | null = run === null ? null : roleOfRun(run);
  // 닫힌 PR 의 라벨은 지금 상태가 아니다
  const openPr: boolean = detail.pullRequest !== null && detail.pullRequest.state === "open";
  return {
    comments: commentsOfIssueAndPullRequest(detail),
    commits: detail.commits,
    testRuns: testRunsOfIssue(detail.runs, detail.issue.number, pullRequestNumbers(detail.pullRequest)),
    running: run === null || role === null ? null : { role: role, run: run },
    workingAt: workingLabelAt(detail.issueEvents),
    prLabels: openPr && detail.pullRequest !== null ? detail.pullRequest.labels.map((label: Label): string => label.name) : [],
    issueLabels: detail.issue.labels.map((label: Label): string => label.name),
    merged: detail.pullRequest?.merged_at != null,
    closed: detail.issue.state === "closed",
  };
}

/**
 * 카드 시각 바로 앞에 시작한 같은 역할의 실행을 돌려줍니다. 코멘트에 실행 표시가 없을 때 로그를 짝짓는 데 써요.
 *
 * ponytail: 시각으로 짝지어요. 같은 역할이 겹쳐 돌면 어긋날 수 있어요. 엔진이 모든 코멘트에 claude-run 표시를 남기면 그걸로 바꿔요.
 */
export function runOfCard(runs: readonly WorkflowRun[], role: Stage, at: string | null): WorkflowRun | null {
  if (at === null) {
    return null;
  }
  const before: WorkflowRun[] = runs.filter((run: WorkflowRun): boolean => roleOfRun(run) === role && run.run_started_at <= at);
  before.sort((a: WorkflowRun, b: WorkflowRun): number => b.run_started_at.localeCompare(a.run_started_at));
  return before[0] ?? null;
}
