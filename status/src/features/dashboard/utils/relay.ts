import { EngineLabel } from "@/config/engine";
import { Stage } from "@/features/dashboard/types/stage";
import { getPullRequestNumbers, findRunRole, getIssueTestRuns, findUnfinishedRun } from "@/features/dashboard/utils/stage";
import { mergeAllComments, isFailedVerdict, isReviewComment, isStopComment, isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import { isTestComment } from "@/utils/comment-kind";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { IssueEvent } from "@/types/github/issue-event";
import type { Label } from "@/types/github/label";
import type { PullRequest } from "@/types/github/pull-request";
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

export interface RunningRole {
  readonly role: Stage;
  readonly run: WorkflowRun;
}

export interface RelaySource {
  readonly comments: readonly Comment[];
  readonly commits: readonly Commit[];
  readonly testRuns: readonly WorkflowRun[];
  readonly running: RunningRole | null;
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
const MERGE_COMMIT_START: string = "Merge ";

const TO_WORKER_AGAIN: string = "일꾼에게 다시 고치기";
const TO_PERSON: string = "멈춤 → 사람 확인";
const TO_NEXT_ROLE: string = "끝나면 다음 역할로";

const HEADING_MARK: RegExp = /^#+\s*/;
const WARNING_MARK: RegExp = /^⚠️\s*/;
const FINDINGS_HEADING: RegExp = /^##\s*지적\s*$/m;
const SECTION_HEADING: RegExp = /^##\s/m;
const NUMBERED_LINE: RegExp = /^\s*\d+\.\s/;
const ROUND_COUNT: RegExp = /\(\d+\/\d+\)/;
// Claude 가 쓴 보고에도 「종료 코드」가 나오므로 엔진이 쓴 줄만 읽는다.
const EXIT_CODE: RegExp = /^## 테스트 명령\n\n`[^\n]*` 종료 코드 (\d+)\./m;
const CI_LOG_HEADING: RegExp = /^### /m;
const FAILED_CHECK_LINE: RegExp = /^- .+: /gm;
const PASSED_GATE_LINE: RegExp = /^- ✅/gm;
const BLOCKED_GATE_LINE: RegExp = /^- ❌/gm;

function getFirstLine(text: string): string {
  return text.split("\n")[0];
}

function getResultText(comment: Comment): string {
  const line: string = getFirstLine(comment.body);
  const dash: number = line.indexOf("—");
  return dash === -1 ? line.replace(HEADING_MARK, "") : line.slice(dash + 1).trim();
}

export function countReviewFindings(body: string): number {
  const afterHeading: string | undefined = body.split(FINDINGS_HEADING)[1];
  if (afterHeading === undefined) {
    return 0;
  }
  const findings: string = afterHeading.split(SECTION_HEADING)[0];
  return findings.split("\n").filter((line: string): boolean => NUMBERED_LINE.test(line)).length;
}

function countMatches(text: string, pattern: RegExp): number {
  return (text.match(pattern) ?? []).length;
}

function isRoundEnd(comment: Comment): boolean {
  return isFailedVerdict(comment) || comment.body.startsWith(CI_FIX_START);
}

function makeTestCard(comment: Comment, commitCount: number): RelayCard {
  const line: string = getFirstLine(comment.body);
  const exitCode: RegExpExecArray | null = EXIT_CODE.exec(comment.body);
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
  } else if (line.includes("❌") && ROUND_COUNT.test(line)) {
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
    const failedCount: number = countMatches(comment.body.split(CI_LOG_HEADING)[0], FAILED_CHECK_LINE);
    return {
      role: Stage.CI,
      status: RelayStatus.FAILED,
      doneLines: [failedCount > 0 ? makeDataLine(`실패한 검사 ${failedCount}개`) : makePlainLine("CI 실패")],
      nextStepText: `실패 → ${TO_WORKER_AGAIN}`,
      time: comment.created_at,
      url: comment.html_url,
    };
  }
  const passedCount: number = countMatches(comment.body, PASSED_GATE_LINE);
  const totalCount: number = passedCount + countMatches(comment.body, BLOCKED_GATE_LINE);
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

function getStepAfterWork(hasTest: boolean, hasReview: boolean): string {
  if (hasTest) {
    return "마침 → 테스터에게";
  }
  if (hasReview) {
    return "마침 → 리뷰어에게";
  }
  return "마침";
}

function makeWorkerCard(commits: readonly Commit[], report: Comment | undefined, nextStepText: string): RelayCard {
  const lastCommit: Commit | undefined = commits.at(-1);
  const doneLines: RelayLine[] = [makeDataLine(`커밋 ${commits.length}개`)];
  if (lastCommit !== undefined) {
    doneLines.push(makeDataLine(getFirstLine(lastCommit.commit.message)));
  }
  return {
    role: Stage.WORK,
    status: RelayStatus.DONE,
    doneLines: doneLines,
    nextStepText: nextStepText,
    time: report?.created_at ?? lastCommit?.commit.committer.date ?? null,
    url: report?.html_url ?? lastCommit?.html_url ?? null,
  };
}

function makeRunningCard(running: RunningRole): RelayCard {
  return {
    role: running.role,
    status: RelayStatus.RUNNING,
    doneLines: [makePlainLine(running.run.status === "in_progress" ? "실행이 도는 중이에요" : "실행 차례를 기다려요")],
    nextStepText: TO_NEXT_ROLE,
    time: running.run.run_started_at,
    url: running.run.html_url,
  };
}

function findQueueCard(comments: readonly Comment[], workingLabelTime: string | null): RelayCard | null {
  const startComment: Comment | undefined = comments.findLast((comment: Comment): boolean =>
    comment.body.startsWith(DISPATCH_START) || comment.body.startsWith(QUESTION_START));
  if (startComment?.body.startsWith(QUESTION_START)) {
    return {
      role: Stage.QUEUE, status: RelayStatus.HALTED, doneLines: [makePlainLine("완료 기준이 없어 질문했어요")],
      nextStepText: "질문 → 사람 답 기다림", time: startComment.created_at, url: startComment.html_url,
    };
  }
  if (startComment === undefined && workingLabelTime === null) {
    return null;
  }
  return {
    role: Stage.QUEUE, status: RelayStatus.DONE, doneLines: [makePlainLine("이슈를 읽고 일꾼 실행을 띄웠어요")],
    nextStepText: "착수 → 일꾼에게", time: startComment?.created_at ?? workingLabelTime, url: startComment?.html_url ?? null,
  };
}

function getRoundNumber(roundEndTimes: readonly string[], time: string): number {
  return roundEndTimes.filter((endTime: string): boolean => endTime < time).length + 1;
}

function makeRoundCards(source: RelaySource, roundEndTimes: readonly string[], round: number): RelayCard[] {
  const comments: Comment[] = source.comments.filter((comment: Comment): boolean => getRoundNumber(roundEndTimes, comment.created_at) === round);
  const commits: Commit[] = source.commits.filter((commit: Commit): boolean => getRoundNumber(roundEndTimes, commit.commit.committer.date) === round);
  const testerCommits: Commit[] = commits.filter((commit: Commit): boolean => isTesterCommit(commit, source.testRuns));
  const workerCommits: Commit[] = commits.filter((commit: Commit): boolean =>
    !testerCommits.includes(commit) && !commit.commit.message.startsWith(MERGE_COMMIT_START));

  const workComment: Comment | undefined = comments.findLast((comment: Comment): boolean => comment.body.startsWith(WORKER_REPORT_START));
  const testComment: Comment | undefined = comments.findLast(isTestComment);
  const reviewComment: Comment | undefined = comments.findLast(isReviewComment);
  const ciComment: Comment | undefined = comments.findLast((comment: Comment): boolean =>
    comment.body.startsWith(CI_FIX_START) || comment.body.startsWith(GATE_START));

  const cards: RelayCard[] = [];
  const queueCard: RelayCard | null = round === 1 ? findQueueCard(comments, source.workingLabelTime) : null;
  if (queueCard !== null) {
    cards.push(queueCard);
  }
  if (workerCommits.length > 0 || workComment !== undefined) {
    cards.push(makeWorkerCard(workerCommits, workComment, getStepAfterWork(testComment !== undefined, reviewComment !== undefined)));
  }
  if (testComment !== undefined) {
    cards.push(makeTestCard(testComment, testerCommits.length));
  } else if (reviewComment !== undefined) {
    cards.push({
      role: Stage.TEST, status: RelayStatus.SKIPPED, doneLines: [makePlainLine("테스트 결과가 없어요")],
      nextStepText: "건너뜀 → 리뷰어에게", time: null, url: null,
    });
  }
  if (reviewComment !== undefined) {
    cards.push(makeReviewCard(reviewComment));
  }
  if (ciComment !== undefined) {
    cards.push(makeCiCard(ciComment));
  }
  return cards;
}

function findRoleIndex(cards: readonly RelayCard[], role: Stage): number {
  return cards.findIndex((card: RelayCard): boolean => card.role === role);
}

function addRunningRole(cards: RelayCard[], running: RunningRole | null): RelayCard[] {
  if (running === null) {
    return cards;
  }
  const cardIndex: number = findRoleIndex(cards, running.role);
  if (cardIndex === -1) {
    return [...cards, makeRunningCard(running)];
  }
  return cards.with(cardIndex, { ...cards[cardIndex], status: RelayStatus.RUNNING, nextStepText: TO_NEXT_ROLE, url: running.run.html_url });
}

function addWaitingCi(cards: RelayCard[], prLabels: readonly string[]): RelayCard[] {
  if (!prLabels.includes(EngineLabel.CI) || findRoleIndex(cards, Stage.CI) !== -1) {
    return cards;
  }
  return [...cards, {
    role: Stage.CI, status: RelayStatus.RUNNING, doneLines: [makePlainLine("CI 결과를 기다려요")],
    nextStepText: "통과하면 병합 관문으로", time: null, url: null,
  }];
}

const STOP_ROLE_PATTERNS: readonly (readonly [RegExp, Stage])[] = [
  // 「테스터(…)를 띄우지 못했어요」는 테스터가 아니라 일꾼이 남긴 말이다.
  [/^⚠️ (작업|일꾼|테스터\(|리뷰어\()/, Stage.WORK],
  [/^⚠️ (테스트|테스터|설정\(\.github\/claude\.yml\))/, Stage.TEST],
  [/^⚠️ (리뷰|지적)/, Stage.REVIEW],
  [/^⚠️ (CI|관문)/, Stage.CI],
];

function findStopRole(body: string): Stage | null {
  for (const [pattern, role] of STOP_ROLE_PATTERNS) {
    if (pattern.test(body)) {
      return role;
    }
  }
  return null;
}

function addStopToCard(card: RelayCard, stop: Comment): RelayCard {
  const reason: RelayLine = makeDataLine(getFirstLine(stop.body).replace(WARNING_MARK, ""));
  return { ...card, status: RelayStatus.HALTED, doneLines: [...card.doneLines, reason], nextStepText: TO_PERSON, url: stop.html_url };
}

function addStopToPreviousCard(cardsByRound: readonly RelayCard[][], stop: Comment): RelayCard[][] {
  const previousCard: RelayCard | undefined = cardsByRound.flat().findLast((card: RelayCard): boolean =>
    card.time !== null && card.time <= stop.created_at);
  return cardsByRound.map((cards: RelayCard[]): RelayCard[] =>
    cards.map((card: RelayCard): RelayCard => card === previousCard ? addStopToCard(card, stop) : card));
}

function addStopToRoleCard(cards: readonly RelayCard[], role: Stage, stop: Comment): RelayCard[] {
  const cardIndex: number = findRoleIndex(cards, role);
  if (cardIndex === -1) {
    const newCard: RelayCard = { role: role, status: RelayStatus.HALTED, doneLines: [], nextStepText: TO_PERSON, time: stop.created_at, url: null };
    return [...cards, addStopToCard(newCard, stop)];
  }
  return cards.with(cardIndex, addStopToCard(cards[cardIndex], stop));
}

function addStop(cardsByRound: readonly RelayCard[][], roundIndex: number, stop: Comment): RelayCard[][] {
  const role: Stage | null = findStopRole(stop.body);
  if (role === null) {
    return addStopToPreviousCard(cardsByRound, stop);
  }
  const isRoundEmpty: boolean = cardsByRound[roundIndex].length === 0;
  const isLastRoleOfPreviousRound: boolean = cardsByRound[roundIndex - 1]?.at(-1)?.role === role;
  const stopRoundIndex: number = isRoundEmpty && isLastRoleOfPreviousRound ? roundIndex - 1 : roundIndex;
  return cardsByRound.with(stopRoundIndex, addStopToRoleCard(cardsByRound[stopRoundIndex], role, stop));
}

function makePersonCard(status: RelayStatus, doneText: string, nextStepText: string): RelayCard {
  return { role: Stage.PERSON, status: status, doneLines: [makePlainLine(doneText)], nextStepText: nextStepText, time: null, url: null };
}

function findPersonCard(source: RelaySource, lastCard: RelayCard): RelayCard | null {
  if (source.isMerged) {
    return makePersonCard(RelayStatus.DONE, "PR 을 병합했어요", "끝");
  }
  if (source.isClosed) {
    return makePersonCard(RelayStatus.DONE, "이슈를 닫았어요", "끝");
  }
  if (lastCard.role === Stage.QUEUE) {
    return null;
  }
  if (source.prLabels.includes(EngineLabel.HALTED) || lastCard.status === RelayStatus.HALTED) {
    return makePersonCard(RelayStatus.WAITING, "멈춘 이유를 보고 이어 가야 해요", "확인하면 다시 착수");
  }
  if (source.prLabels.includes(EngineLabel.PASSED)) {
    return makePersonCard(RelayStatus.WAITING, "PR 병합을 기다려요", "병합하면 끝");
  }
  return null;
}

function addEnding(cards: readonly RelayCard[], source: RelaySource): readonly RelayCard[] {
  const lastCard: RelayCard = cards[cards.length - 1];
  const isLimited: boolean = !source.isClosed && [...source.prLabels, ...source.issueLabels].includes(EngineLabel.LIMIT);
  if (isLimited) {
    const doneLines: RelayLine[] = [...lastCard.doneLines, makePlainLine("사용량 한도에 걸렸어요")];
    return cards.with(-1, { ...lastCard, status: RelayStatus.WAITING, doneLines: doneLines, nextStepText: "한도가 풀리면 다시 돌아요" });
  }
  const personCard: RelayCard | null = findPersonCard(source, lastCard);
  return personCard === null ? cards : [...cards, personCard];
}

export function makeRelayRounds(source: RelaySource): RelayRound[] {
  const roundEndTimes: string[] = source.comments.filter(isRoundEnd).map((comment: Comment): string => comment.created_at);
  let cardsByRound: RelayCard[][] = [];
  for (let round: number = 1; round <= roundEndTimes.length + 1; round += 1) {
    cardsByRound.push(makeRoundCards(source, roundEndTimes, round));
  }

  const lastRoundCards: RelayCard[] = addRunningRole(cardsByRound[cardsByRound.length - 1], source.running);
  cardsByRound = cardsByRound.with(-1, addWaitingCi(lastRoundCards, source.prLabels));

  for (const stop of source.comments.filter(isStopComment)) {
    const roundIndex: number = getRoundNumber(roundEndTimes, stop.created_at) - 1;
    cardsByRound = addStop(cardsByRound, roundIndex, stop);
  }

  const rounds: RelayRound[] = cardsByRound
    .map((cards: RelayCard[], index: number): RelayRound => ({ round: index + 1, cards: cards }))
    .filter((round: RelayRound): boolean => round.cards.length > 0);
  const lastRound: RelayRound | undefined = rounds.at(-1);
  if (lastRound === undefined) {
    return [];
  }
  return rounds.with(-1, { ...lastRound, cards: addEnding(lastRound.cards, source) });
}

function findWorkingLabelTime(events: readonly IssueEvent[]): string | null {
  const event: IssueEvent | undefined = events.find((record: IssueEvent): boolean =>
    record.event === "labeled" && "label" in record && record.label.name === EngineLabel.WORKING);
  return event?.created_at ?? null;
}

export function makeRelaySource(detail: IssueDetail): RelaySource {
  const run: WorkflowRun | null = findUnfinishedRun(detail);
  const role: Stage | null = run === null ? null : findRunRole(run);
  const openPullRequest: PullRequest | null = detail.pullRequest?.state === "open" ? detail.pullRequest : null;
  return {
    comments: mergeAllComments(detail),
    commits: detail.commits,
    testRuns: getIssueTestRuns(detail.runs, detail.issue.number, getPullRequestNumbers(detail.pullRequest)),
    running: run === null || role === null ? null : { role: role, run: run },
    workingLabelTime: findWorkingLabelTime(detail.issueEvents),
    prLabels: (openPullRequest?.labels ?? []).map((label: Label): string => label.name),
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
  const newestFirst: WorkflowRun[] = runs
    .filter((run: WorkflowRun): boolean => findRunRole(run) === role && run.run_started_at <= cardTime)
    .toSorted((left: WorkflowRun, right: WorkflowRun): number => right.run_started_at.localeCompare(left.run_started_at));
  return newestFirst[0] ?? null;
}
