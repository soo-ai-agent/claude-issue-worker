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

export interface RelayCard {
  readonly role: Stage;
  readonly status: RelayStatus;
  readonly did: readonly RelayLine[];
  readonly handoff: string;
  readonly at: string | null;
  readonly url: string | null;
}

export interface RelayRound {
  readonly round: number;
  readonly cards: readonly RelayCard[];
}

export interface RelaySource {
  readonly comments: readonly Comment[];
  readonly commits: readonly Commit[];
  readonly testRuns: readonly WorkflowRun[];
  readonly running: { readonly role: Stage; readonly run: WorkflowRun } | null;
  readonly workingAt: string | null;
  readonly prLabels: readonly string[];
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

function verdictText(comment: Comment): string {
  const line: string = firstLine(comment.body);
  const dash: number = line.indexOf("—");
  return dash === -1 ? line.replace(/^#+\s*/, "") : line.slice(dash + 1).trim();
}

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
  // Claude 가 쓴 보고에도 「종료 코드」가 나오므로 엔진이 쓴 줄만 읽는다.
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

export function relayRounds(source: RelaySource): RelayRound[] {
  const ends: string[] = source.comments.filter(isRoundEnd).map((comment: Comment): string => comment.created_at);
  const roundOf = (time: string): number => ends.filter((end: string): boolean => end < time).length + 1;
  const inRound = (round: number) => (comment: Comment): boolean => roundOf(comment.created_at) === round;

  const rounds: RelayCard[][] = [];
  for (let round: number = 1; round <= ends.length + 1; round += 1) {
    const comments: Comment[] = source.comments.filter(inRound(round));
    const commits: Commit[] = source.commits.filter((commit: Commit): boolean => roundOf(commit.commit.committer.date) === round);
    const testerCommits: Commit[] = commits.filter((commit: Commit): boolean => isTesterCommit(commit, source.testRuns));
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
  if (source.prLabels.includes(EngineLabel.CI) && !hasRole(last, Stage.CI)) {
    last.push({
      role: Stage.CI, status: RelayStatus.RUNNING, did: [ui("CI 결과를 기다려요")],
      handoff: "통과하면 병합 관문으로", at: null, url: null,
    });
  }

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

function roleOfStop(body: string): Stage | undefined {
  // 「테스터(…)를 띄우지 못했어요」는 테스터가 아니라 일꾼이 남긴 말이다.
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

export function relaySourceOfDetail(detail: IssueDetail): RelaySource {
  const run: WorkflowRun | null = unfinishedRunOfDetail(detail);
  const role: Stage | null = run === null ? null : roleOfRun(run);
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

// ponytail: 시각으로 짝지으므로 같은 역할이 겹쳐 돌면 다른 실행을 고를 수 있다.
export function runOfCard(runs: readonly WorkflowRun[], role: Stage, at: string | null): WorkflowRun | null {
  if (at === null) {
    return null;
  }
  const before: WorkflowRun[] = runs.filter((run: WorkflowRun): boolean => roleOfRun(run) === role && run.run_started_at <= at);
  before.sort((a: WorkflowRun, b: WorkflowRun): number => b.run_started_at.localeCompare(a.run_started_at));
  return before[0] ?? null;
}
