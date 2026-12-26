import { EngineLabel } from "@/config/engine";
import { Stage } from "@/features/dashboard/types/stage";
import { getPullRequestNumbers, findRunRole, getIssueTestRuns, findUnfinishedRun } from "@/features/dashboard/utils/stage";
import { mergeAllComments, isReviewComment, isStopComment, isTesterCommit } from "@/features/dashboard/utils/work-rounds";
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

function makeDataLine(text: string): RelayLine {
  return { text: text, isData: true };
}

function makePlainLine(text: string): RelayLine {
  return { text: text, isData: false };
}

export interface RelayCard {
  readonly role: Stage;
  readonly status: RelayStatus;
  readonly doneLines: readonly RelayLine[];
  readonly nextStepText: string;
  readonly time: string | null;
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
  readonly workingLabelTime: string | null;
  readonly prLabels: readonly string[];
  readonly issueLabels: readonly string[];
  readonly isMerged: boolean;
  readonly isClosed: boolean;
}

const DISPATCH_START: string = "🤖 착수";
const QUESTION_START: string = "❓";
const WORKER_REPORT_START: string = "🤖 Claude 실행 결과";
const CI_FIX_START: string = "## 🛠";
const GATE_START: string = "## 🚦";

const TO_WORKER_AGAIN: string = "일꾼에게 다시 고치기";
const TO_PERSON: string = "멈춤 → 사람 확인";

function getFirstLine(text: string): string {
  return text.split("\n")[0];
}

function getResultText(comment: Comment): string {
  const line: string = getFirstLine(comment.body);
  const dash: number = line.indexOf("—");
  return dash === -1 ? line.replace(/^#+\s*/, "") : line.slice(dash + 1).trim();
}

export function countReviewFindings(body: string): number {
  const after: string | undefined = body.split(/^##\s*지적\s*$/m)[1];
  if (after === undefined) {
    return 0;
  }
  const section: string = after.split(/^##\s/m)[0];
  return section.split("\n").filter((line: string): boolean => /^\s*\d+\.\s/.test(line)).length;
}

function isRoundEnd(comment: Comment): boolean {
  const failedVerdict: boolean = (isTestComment(comment) || isReviewComment(comment)) && getFirstLine(comment.body).includes("❌");
  return failedVerdict || comment.body.startsWith(CI_FIX_START);
}

function makeTestCard(comment: Comment, commitCount: number): RelayCard {
  const line: string = getFirstLine(comment.body);
  // Claude 가 쓴 보고에도 「종료 코드」가 나오므로 엔진이 쓴 줄만 읽는다.
  const exitCode: RegExpExecArray | null = /^## 테스트 명령\n\n`[^\n]*` 종료 코드 (\d+)\./m.exec(comment.body);
  const doneLines: RelayLine[] = [makeDataLine(`결과 ${getResultText(comment)}`)];
  const facts: string[] = [];
  if (commitCount > 0) {
    facts.push(`테스트 커밋 ${commitCount}개`);
  }
  if (exitCode !== null) {
    facts.push(`종료 코드 ${exitCode[1]}`);
  }
  if (facts.length > 0) {
    doneLines.push(makeDataLine(facts.join(" · ")));
  }
  let status: RelayStatus = RelayStatus.HALTED;
  let nextStepText: string = TO_PERSON;
  if (line.includes("✅")) {
    status = RelayStatus.PASSED;
    nextStepText = "통과 → 리뷰어에게";
  } else if (line.includes("❌") && /\(\d+\/\d+\)/.test(line)) {
    status = RelayStatus.FAILED;
    nextStepText = `실패 → ${TO_WORKER_AGAIN}`;
  }
  return { role: Stage.TEST, status: status, doneLines: doneLines, nextStepText: nextStepText, time: comment.created_at, url: comment.html_url };
}

function makeReviewCard(comment: Comment): RelayCard {
  const line: string = getFirstLine(comment.body);
  const doneLines: RelayLine[] = [makeDataLine(`판정 ${getResultText(comment)}`), makeDataLine(`지적 ${countReviewFindings(comment.body)}개`)];
  let status: RelayStatus = RelayStatus.HALTED;
  let nextStepText: string = TO_PERSON;
  if (line.includes("✅")) {
    status = RelayStatus.PASSED;
    nextStepText = "통과 → CI 확인으로";
  } else if (line.includes("❌")) {
    status = RelayStatus.CHANGES;
    nextStepText = `수정 요청 → ${TO_WORKER_AGAIN}`;
  }
  return { role: Stage.REVIEW, status: status, doneLines: doneLines, nextStepText: nextStepText, time: comment.created_at, url: comment.html_url };
}

function makeCiCard(comment: Comment): RelayCard {
  if (comment.body.startsWith(CI_FIX_START)) {
    const failedCount: number = (comment.body.split(/^### /m)[0].match(/^- .+: /gm) ?? []).length;
    return {
      role: Stage.CI,
      status: RelayStatus.FAILED,
      doneLines: [failedCount > 0 ? makeDataLine(`실패한 검사 ${failedCount}개`) : makePlainLine("CI 실패")],
      nextStepText: `실패 → ${TO_WORKER_AGAIN}`,
      time: comment.created_at,
      url: comment.html_url,
    };
  }
  const passedCount: number = (comment.body.match(/^- ✅/gm) ?? []).length;
  const totalCount: number = passedCount + (comment.body.match(/^- ❌/gm) ?? []).length;
  const isAutoMerge: boolean = comment.body.includes("를 병합해요");
  return {
    role: Stage.CI,
    status: RelayStatus.PASSED,
    doneLines: [makePlainLine("CI 통과"), makeDataLine(`병합 관문 ${passedCount}/${totalCount} 지남`)],
    nextStepText: isAutoMerge ? "통과 → 자동 병합" : "통과 → 사람이 병합",
    time: comment.created_at,
    url: comment.html_url,
  };
}

function makeWorkerCard(commits: readonly Commit[], report: Comment | undefined, nextStage: Stage | undefined): RelayCard {
  const last: Commit | undefined = commits.at(-1);
  const doneLines: RelayLine[] = [makeDataLine(`커밋 ${commits.length}개`)];
  if (last !== undefined) {
    doneLines.push(makeDataLine(getFirstLine(last.commit.message)));
  }
  let nextStepText: string = "마침";
  if (nextStage === Stage.TEST) {
    nextStepText = "마침 → 테스터에게";
  } else if (nextStage === Stage.REVIEW) {
    nextStepText = "마침 → 리뷰어에게";
  }
  return {
    role: Stage.WORK,
    status: RelayStatus.DONE,
    doneLines: doneLines,
    nextStepText: nextStepText,
    time: report?.created_at ?? last?.commit.committer.date ?? null,
    url: report?.html_url ?? last?.html_url ?? null,
  };
}

function makeRunningCard(role: Stage, run: WorkflowRun): RelayCard {
  return {
    role: role,
    status: RelayStatus.RUNNING,
    doneLines: [makePlainLine(run.status === "in_progress" ? "실행이 도는 중이에요" : "실행 차례를 기다려요")],
    nextStepText: "끝나면 다음 역할로",
    time: run.run_started_at,
    url: run.html_url,
  };
}

function hasRole(cards: readonly RelayCard[], role: Stage): boolean {
  return cards.some((card: RelayCard): boolean => card.role === role);
}

export function makeRelayRounds(source: RelaySource): RelayRound[] {
  const roundEndTimes: string[] = source.comments.filter(isRoundEnd).map((comment: Comment): string => comment.created_at);
  const getRound = (time: string): number => roundEndTimes.filter((end: string): boolean => end < time).length + 1;
  const makeRoundCheck = (round: number) => (comment: Comment): boolean => getRound(comment.created_at) === round;

  const rounds: RelayCard[][] = [];
  for (let round: number = 1; round <= roundEndTimes.length + 1; round += 1) {
    const comments: Comment[] = source.comments.filter(makeRoundCheck(round));
    const commits: Commit[] = source.commits.filter((commit: Commit): boolean => getRound(commit.commit.committer.date) === round);
    const testerCommits: Commit[] = commits.filter((commit: Commit): boolean => isTesterCommit(commit, source.testRuns));
    const workerCommits: Commit[] = commits.filter((commit: Commit): boolean =>
      !testerCommits.includes(commit) && !commit.commit.message.startsWith("Merge "));
    const cards: RelayCard[] = [];

    if (round === 1) {
      const startComment: Comment | undefined = comments.findLast((comment: Comment): boolean =>
        comment.body.startsWith(DISPATCH_START) || comment.body.startsWith(QUESTION_START));
      if (startComment?.body.startsWith(QUESTION_START)) {
        cards.push({
          role: Stage.QUEUE, status: RelayStatus.HALTED, doneLines: [makePlainLine("완료 기준이 없어 질문했어요")],
          nextStepText: "질문 → 사람 답 기다림", time: startComment.created_at, url: startComment.html_url,
        });
      } else if (startComment !== undefined || source.workingLabelTime !== null) {
        cards.push({
          role: Stage.QUEUE, status: RelayStatus.DONE, doneLines: [makePlainLine("이슈를 읽고 일꾼 실행을 띄웠어요")],
          nextStepText: "착수 → 일꾼에게", time: startComment?.created_at ?? source.workingLabelTime, url: startComment?.html_url ?? null,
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
      cards.push(makeWorkerCard(workerCommits, report, next));
    }
    if (test !== undefined) {
      cards.push(makeTestCard(test, testerCommits.length));
    } else if (review !== undefined) {
      cards.push({
        role: Stage.TEST, status: RelayStatus.SKIPPED, doneLines: [makePlainLine("테스트 결과가 없어요")],
        nextStepText: "건너뜀 → 리뷰어에게", time: null, url: null,
      });
    }
    if (review !== undefined) {
      cards.push(makeReviewCard(review));
    }
    if (ci !== undefined) {
      cards.push(makeCiCard(ci));
    }
    rounds.push(cards);
  }

  const last: RelayCard[] = rounds[rounds.length - 1];
  if (source.running !== null) {
    const { role, run } = source.running;
    const index: number = last.findIndex((card: RelayCard): boolean => card.role === role);
    if (index === -1) {
      last.push(makeRunningCard(role, run));
    } else {
      last[index] = { ...last[index], status: RelayStatus.RUNNING, nextStepText: "끝나면 다음 역할로", url: run.html_url };
    }
  }
  if (source.prLabels.includes(EngineLabel.CI) && !hasRole(last, Stage.CI)) {
    last.push({
      role: Stage.CI, status: RelayStatus.RUNNING, doneLines: [makePlainLine("CI 결과를 기다려요")],
      nextStepText: "통과하면 병합 관문으로", time: null, url: null,
    });
  }

  for (const stop of source.comments.filter(isStopComment)) {
    const reason: RelayLine = makeDataLine(getFirstLine(stop.body).replace(/^⚠️\s*/, ""));
    const makeHaltedCard = (card: RelayCard): RelayCard => ({
      ...card, status: RelayStatus.HALTED, doneLines: [...card.doneLines, reason], nextStepText: TO_PERSON, url: stop.html_url,
    });
    const role: Stage | undefined = findStopRole(stop.body);
    if (role === undefined) {
      const previousCard: RelayCard | undefined = rounds.flat().findLast((card: RelayCard): boolean =>
        card.time !== null && card.time <= stop.created_at);
      const cards: RelayCard[] | undefined = rounds.find((round: RelayCard[]): boolean => previousCard !== undefined && round.includes(previousCard));
      if (previousCard !== undefined && cards !== undefined) {
        cards[cards.indexOf(previousCard)] = makeHaltedCard(previousCard);
      }
      continue;
    }
    let index: number = getRound(stop.created_at) - 1;
    const previousEnd: RelayCard | undefined = rounds[index - 1]?.at(-1);
    if (rounds[index].length === 0 && previousEnd?.role === role) {
      index -= 1;
    }
    const cards: RelayCard[] = rounds[index];
    const cardIndex: number = cards.findIndex((card: RelayCard): boolean => card.role === role);
    if (cardIndex === -1) {
      cards.push(makeHaltedCard({ role: role, status: RelayStatus.HALTED, doneLines: [], nextStepText: TO_PERSON, time: stop.created_at, url: null }));
    } else {
      cards[cardIndex] = makeHaltedCard(cards[cardIndex]);
    }
  }

  const result: RelayRound[] = rounds
    .map((cards: RelayCard[], index: number): RelayRound => ({ round: index + 1, cards: cards }))
    .filter((round: RelayRound): boolean => round.cards.length > 0);
  const lastRound: RelayRound | undefined = result.at(-1);
  if (lastRound === undefined) {
    return [];
  }
  const isLimited: boolean = [...source.prLabels, ...source.issueLabels].includes(EngineLabel.LIMIT);
  const lastCard: RelayCard | undefined = lastRound.cards.at(-1);
  if (isLimited && lastCard !== undefined) {
    const waitingCard: RelayCard = {
      ...lastCard, status: RelayStatus.WAITING, doneLines: [...lastCard.doneLines, makePlainLine("사용량 한도에 걸렸어요")], nextStepText: "한도가 풀리면 다시 돌아요",
    };
    return [...result.slice(0, -1), { ...lastRound, cards: [...lastRound.cards.slice(0, -1), waitingCard] }];
  }
  const personCard: RelayCard | null = makePersonCard(source, lastRound.cards);
  return personCard === null
    ? result
    : [...result.slice(0, -1), { ...lastRound, cards: [...lastRound.cards, personCard] }];
}

function makePersonCard(source: RelaySource, cards: readonly RelayCard[]): RelayCard | null {
  const makeCard = (status: RelayStatus, doneText: string, nextStepText: string): RelayCard => ({
    role: Stage.PERSON, status: status, doneLines: [makePlainLine(doneText)], nextStepText: nextStepText, time: null, url: null,
  });
  if (source.isMerged) {
    return makeCard(RelayStatus.DONE, "PR 을 병합했어요", "끝");
  }
  if (source.isClosed) {
    return makeCard(RelayStatus.DONE, "이슈를 닫았어요", "끝");
  }
  if (cards.at(-1)?.role === Stage.QUEUE) {
    return null;
  }
  const isHalted: boolean = source.prLabels.includes(EngineLabel.HALTED) || cards.at(-1)?.status === RelayStatus.HALTED;
  if (isHalted) {
    return makeCard(RelayStatus.WAITING, "멈춘 이유를 보고 이어 가야 해요", "확인하면 다시 착수");
  }
  if (source.prLabels.includes(EngineLabel.PASSED)) {
    return makeCard(RelayStatus.WAITING, "PR 병합을 기다려요", "병합하면 끝");
  }
  return null;
}

function findStopRole(body: string): Stage | undefined {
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

function findWorkingLabelTime(events: readonly IssueEvent[]): string | null {
  const event: IssueEvent | undefined = events.find((record: IssueEvent): boolean =>
    record.event === "labeled" && "label" in record && record.label.name === EngineLabel.WORKING);
  return event?.created_at ?? null;
}

export function makeRelaySource(detail: IssueDetail): RelaySource {
  const run: WorkflowRun | null = findUnfinishedRun(detail);
  const role: Stage | null = run === null ? null : findRunRole(run);
  const isPrOpen: boolean = detail.pullRequest !== null && detail.pullRequest.state === "open";
  return {
    comments: mergeAllComments(detail),
    commits: detail.commits,
    testRuns: getIssueTestRuns(detail.runs, detail.issue.number, getPullRequestNumbers(detail.pullRequest)),
    running: run === null || role === null ? null : { role: role, run: run },
    workingLabelTime: findWorkingLabelTime(detail.issueEvents),
    prLabels: isPrOpen && detail.pullRequest !== null ? detail.pullRequest.labels.map((label: Label): string => label.name) : [],
    issueLabels: detail.issue.labels.map((label: Label): string => label.name),
    isMerged: detail.pullRequest?.merged_at != null,
    isClosed: detail.issue.state === "closed",
  };
}

// ponytail: 시각으로 짝지으므로 같은 역할이 겹쳐 돌면 다른 실행을 고를 수 있다.
export function findCardRun(runs: readonly WorkflowRun[], role: Stage, cardTime: string | null): WorkflowRun | null {
  if (cardTime === null) {
    return null;
  }
  const earlierRuns: WorkflowRun[] = runs.filter((run: WorkflowRun): boolean => findRunRole(run) === role && run.run_started_at <= cardTime);
  earlierRuns.sort((a: WorkflowRun, b: WorkflowRun): number => b.run_started_at.localeCompare(a.run_started_at));
  return earlierRuns[0] ?? null;
}
