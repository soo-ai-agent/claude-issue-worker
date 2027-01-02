import { EngineLabel } from "@/config/engine";
import { Stage } from "@/features/dashboard/types";
import { getStopTitle } from "@/features/dashboard/utils/comment-title";
import { findUnfinishedRun, getIssueTestRuns, getPullRequestNumbers, getRoleRuns, type RoleRun } from "@/features/dashboard/utils/issue-runs";
import { makeCiCard, makeDataLine, makePlainLine, makeQueueCards, makeReviewCard, makeTestCard, makeWorkCard, type RelayCard, RelayStatus } from "@/features/dashboard/utils/relay-card";
import { getLabelNames } from "@/features/dashboard/utils/stage";
import { getRoundEndTimes, getRoundIndex, isTesterCommit, mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import type { Comment, Commit, WorkflowRun, IssueEvent } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import { CommentStart, isCiFailedComment, isRestartOrVerdict, isReviewComment, isStopComment, isTestComment } from "@/utils/comment-kind";

export interface RelayRound {
  round: number;
  cards: RelayCard[];
}

type RelayCardBase = Pick<RelayCard, "role" | "doneLines" | "time">;

export interface RelaySource {
  comments: Comment[];
  commits: Commit[];
  testRuns: WorkflowRun[];
  unfinishedRun: RoleRun | null;
  workingLabelTime: string;
  prLabels: string[];
  issueLabels: string[];
  isMerged: boolean;
  isClosed: boolean;
}

export function makeRelaySource(detail: IssueDetail): RelaySource {
  const { issue, pullRequest }: IssueDetail = detail;
  const prNumbers: number[] = getPullRequestNumbers(pullRequest);
  const workingLabelEvent: IssueEvent | undefined = detail.issueEvents.find((event: IssueEvent): boolean => event.event === "labeled" && "label" in event && event.label.name === EngineLabel.WORKING);
  return {
    comments: mergeAllComments(detail),
    commits: detail.commits,
    testRuns: getIssueTestRuns(detail.runs, issue.number, prNumbers),
    unfinishedRun: findUnfinishedRun(detail.runs, issue.number, prNumbers),
    workingLabelTime: workingLabelEvent?.created_at ?? "",
    prLabels: pullRequest?.state === "open" ? getLabelNames(pullRequest.labels) : [],
    issueLabels: getLabelNames(issue.labels),
    isMerged: pullRequest !== null && pullRequest.merged_at !== "",
    isClosed: issue.state === "closed",
  };
}

export function makeRelayRounds(source: RelaySource): RelayRound[] {
  const roundEndTimes: string[] = getRoundEndTimes(source.comments);
  const recordedCards: RelayCard[][] = makeRecordedCards(source, roundEndTimes);
  const cardsWithRunning: RelayCard[][] = addRunningCards(recordedCards, source);
  const cardsWithStops: RelayCard[][] = addStops(cardsWithRunning, source, roundEndTimes);

  const allRounds: RelayRound[] = cardsWithStops.map((cards: RelayCard[], index: number): RelayRound => ({ round: index + 1, cards }));
  const rounds: RelayRound[] = allRounds.filter((round: RelayRound): boolean => round.cards.length > 0);
  return addEndingToLastRound(rounds, source);
}

function makeRecordedCards(source: RelaySource, roundEndTimes: readonly string[]): RelayCard[][] {
  const cardsByRound: RelayCard[][] = [];
  for (let index: number = 0; index <= roundEndTimes.length; index += 1) {
    const comments: Comment[] = source.comments.filter((comment: Comment): boolean => getRoundIndex(roundEndTimes, comment.created_at) === index);
    const commits: Commit[] = source.commits.filter((commit: Commit): boolean => getRoundIndex(roundEndTimes, commit.commit.committer.date) === index);
    const queueCards: RelayCard[] = index === 0 ? makeQueueCards(comments, source.workingLabelTime) : [];
    const roleCards: RelayCard[] = makeRoleCards(comments, commits, source.testRuns);
    cardsByRound.push([...queueCards, ...roleCards]);
  }
  return cardsByRound;
}

const SKIPPED_TEST_CARD: RelayCard = {
  role: Stage.TEST,
  status: RelayStatus.SKIPPED,
  doneLines: [makePlainLine("테스트 결과가 없어요")],
  nextStepText: "건너뜀 → 리뷰어에게",
  time: "",
  url: "",
};

function makeRoleCards(comments: readonly Comment[], commits: readonly Commit[], testRuns: readonly WorkflowRun[]): RelayCard[] {
  const workReport: Comment | undefined = comments.findLast((comment: Comment): boolean => comment.body.startsWith(CommentStart.WORK_REPORT));
  const testComment: Comment | undefined = comments.findLast(isTestComment);
  const reviewComment: Comment | undefined = comments.findLast(isReviewComment);
  const ciComment: Comment | undefined = comments.findLast((comment: Comment): boolean => isCiFailedComment(comment) || comment.body.startsWith(CommentStart.GATE));

  const testerCommits: Commit[] = commits.filter((commit: Commit): boolean => isTesterCommit(commit, testRuns));
  const workerCommits: Commit[] = commits.filter((commit: Commit): boolean => {
    const isMergeCommit: boolean = commit.commit.message.startsWith("Merge ");
    return !isMergeCommit && !testerCommits.includes(commit);
  });

  const cards: RelayCard[] = [];
  if (workerCommits.length > 0 || workReport !== undefined) {
    const nextStepText: string = getWorkNextStepText(testComment !== undefined, reviewComment !== undefined);
    cards.push(makeWorkCard(workerCommits, workReport, nextStepText));
  }
  if (testComment !== undefined) {
    cards.push(makeTestCard(testComment, testerCommits.length));
  } else if (reviewComment !== undefined) {
    cards.push(SKIPPED_TEST_CARD);
  }
  if (reviewComment !== undefined) {
    cards.push(makeReviewCard(reviewComment));
  }
  if (ciComment !== undefined) {
    cards.push(makeCiCard(ciComment));
  }
  return cards;
}

function getWorkNextStepText(hasTest: boolean, hasReview: boolean): string {
  if (hasTest) {
    return "마침 → 테스터에게";
  }
  if (hasReview) {
    return "마침 → 리뷰어에게";
  }
  return "마침";
}

function addRunningCards(cardsByRound: readonly RelayCard[][], source: RelaySource): RelayCard[][] {
  const lastCards: RelayCard[] = cardsByRound[cardsByRound.length - 1];
  const cardsWithRunning: RelayCard[] = source.unfinishedRun === null ? lastCards : addRunningRole(lastCards, source.unfinishedRun);
  return cardsByRound.with(-1, addWaitingCi(cardsWithRunning, source.prLabels));
}

function addRunningRole(cards: readonly RelayCard[], { role, run }: RoleRun): RelayCard[] {
  const isStarted: boolean = run.status === "in_progress";
  const doneText: string = isStarted ? "실행이 도는 중이에요" : "실행 차례를 기다려요";
  const newCard: RelayCardBase = { role, doneLines: [makePlainLine(doneText)], time: run.run_started_at };
  const oldCard: RelayCard | undefined = cards.find((card: RelayCard): boolean => card.role === role);
  return putCard(cards, {
    ...(oldCard ?? newCard),
    status: RelayStatus.RUNNING,
    nextStepText: "끝나면 다음 역할로",
    url: run.html_url,
  });
}

// CI 는 엔진의 실행 목록에 없어 PR 라벨로만 안다
function addWaitingCi(cards: RelayCard[], prLabels: string[]): RelayCard[] {
  const hasCiCard: boolean = cards.some((card: RelayCard): boolean => card.role === Stage.CI);
  if (hasCiCard || !prLabels.includes(EngineLabel.CI)) {
    return cards;
  }
  const ciCard: RelayCard = {
    role: Stage.CI,
    status: RelayStatus.RUNNING,
    doneLines: [makePlainLine("CI 결과를 기다려요")],
    nextStepText: "통과하면 병합 관문으로",
    time: "",
    url: "",
  };
  return [...cards, ciCard];
}

function putCard(cards: readonly RelayCard[], newCard: RelayCard): RelayCard[] {
  const index: number = cards.findIndex((card: RelayCard): boolean => card.role === newCard.role);
  return index === -1 ? [...cards, newCard] : cards.with(index, newCard);
}

// 엔진이 멈춤 코멘트의 ⚠️ 바로 뒤에 적는 말이다. 위에서부터 처음 맞는 줄을 쓴다
const ROLE_BY_STOP_WORD: [string, Stage][] = [
  ["작업", Stage.WORK],
  ["일꾼", Stage.WORK],
  // 「테스터(…)를 띄우지 못했어요」는 일꾼이 남긴 말이다
  ["테스터(", Stage.WORK],
  ["리뷰어(", Stage.WORK],
  ["테스트", Stage.TEST],
  ["테스터", Stage.TEST],
  ["설정(.github/claude.yml)", Stage.TEST],
  ["리뷰", Stage.REVIEW],
  ["지적", Stage.REVIEW],
  ["CI", Stage.CI],
  ["관문", Stage.CI],
];

function findStopRole(stop: Comment): Stage | null {
  for (const [word, role] of ROLE_BY_STOP_WORD) {
    if (stop.body.startsWith(`${CommentStart.STOP} ${word}`)) {
      return role;
    }
  }
  return null;
}

function addStops(cardsByRound: RelayCard[][], source: RelaySource, roundEndTimes: string[]): RelayCard[][] {
  const openStops: Comment[] = source.comments.filter((comment: Comment): boolean => isStopComment(comment) && !isStopResolved(comment, source));
  let result: RelayCard[][] = cardsByRound;
  for (const stop of openStops) {
    result = addStop(result, getRoundIndex(roundEndTimes, stop.created_at), stop);
  }
  return result;
}

// 일꾼은 멈춤 코멘트 바로 뒤에 같은 실행의 보고를 남긴다
function isStopResolved(stop: Comment, source: RelaySource): boolean {
  const { comments, unfinishedRun }: RelaySource = source;
  if (unfinishedRun !== null && unfinishedRun.run.run_started_at > stop.created_at) {
    return true;
  }
  const commentsAfterStop: Comment[] = comments.slice(comments.indexOf(stop) + 1);
  return commentsAfterStop.some(isRestartOrVerdict);
}

function addStop(cardsByRound: RelayCard[][], roundIndex: number, stop: Comment): RelayCard[][] {
  const role: Stage | null = findStopRole(stop);
  if (role === null) {
    return addStopToPreviousCard(cardsByRound, stop);
  }

  const isRoundEmpty: boolean = cardsByRound[roundIndex].length === 0;
  const lastCardBefore: RelayCard | undefined = cardsByRound[roundIndex - 1]?.at(-1);
  const isJustEnded: boolean = isRoundEmpty && lastCardBefore?.role === role;
  const index: number = isJustEnded ? roundIndex - 1 : roundIndex;

  const cards: RelayCard[] = cardsByRound[index];
  const oldCard: RelayCard | undefined = cards.find((card: RelayCard): boolean => card.role === role);
  const newCard: RelayCardBase = { role, doneLines: [], time: stop.created_at };
  const haltedCard: RelayCard = makeHaltedCard(oldCard ?? newCard, stop);
  return cardsByRound.with(index, putCard(cards, haltedCard));
}

function addStopToPreviousCard(cardsByRound: RelayCard[][], stop: Comment): RelayCard[][] {
  const cardsBeforeStop: RelayCard[] = cardsByRound.flat().filter((card: RelayCard): boolean => card.time !== "" && card.time <= stop.created_at);
  const previousCard: RelayCard | undefined = cardsBeforeStop.at(-1);
  if (previousCard === undefined) {
    return cardsByRound;
  }
  const index: number = cardsByRound.findIndex((cards: readonly RelayCard[]): boolean => cards.includes(previousCard));
  const haltedCard: RelayCard = makeHaltedCard(previousCard, stop);
  return cardsByRound.with(index, putCard(cardsByRound[index], haltedCard));
}

function makeHaltedCard(card: RelayCardBase, stop: Comment): RelayCard {
  return {
    ...card,
    status: RelayStatus.HALTED,
    doneLines: [...card.doneLines, makeDataLine(getStopTitle(stop.body))],
    nextStepText: "멈춤 → 사람 확인",
    url: stop.html_url,
  };
}

function addEndingToLastRound(rounds: RelayRound[], source: RelaySource): RelayRound[] {
  const lastRound: RelayRound | undefined = rounds.at(-1);
  if (lastRound === undefined) {
    return rounds;
  }
  return rounds.with(-1, { ...lastRound, cards: addEnding(lastRound.cards, source) });
}

function addEnding(cards: RelayCard[], source: RelaySource): RelayCard[] {
  const lastCard: RelayCard = cards[cards.length - 1];
  const isLimited: boolean = source.prLabels.includes(EngineLabel.LIMIT) || source.issueLabels.includes(EngineLabel.LIMIT);
  if (isLimited && !source.isClosed) {
    return cards.with(-1, {
      ...lastCard,
      status: RelayStatus.WAITING,
      doneLines: [...lastCard.doneLines, makePlainLine("사용량 한도에 걸렸어요")],
      nextStepText: "한도가 풀리면 다시 돌아요",
    });
  }
  return [...cards, ...makePersonCards(source, lastCard)];
}

function makePersonCards(source: RelaySource, lastCard: RelayCard): RelayCard[] {
  if (source.isMerged) {
    return [makePersonCard(RelayStatus.DONE, "PR 을 병합했어요", "끝")];
  }
  if (source.isClosed) {
    return [makePersonCard(RelayStatus.DONE, "이슈를 닫았어요", "끝")];
  }
  if (lastCard.role === Stage.QUEUE || source.unfinishedRun !== null) {
    return [];
  }
  if (source.prLabels.includes(EngineLabel.HALTED) || lastCard.status === RelayStatus.HALTED) {
    return [makePersonCard(RelayStatus.WAITING, "멈춘 이유를 보고 이어 가야 해요", "확인하면 다시 착수")];
  }
  if (source.prLabels.includes(EngineLabel.PASSED)) {
    return [makePersonCard(RelayStatus.WAITING, "PR 병합을 기다려요", "병합하면 끝")];
  }
  return [];
}

function makePersonCard(status: RelayStatus, doneText: string, nextStepText: string): RelayCard {
  return {
    role: Stage.PERSON,
    status,
    doneLines: [makePlainLine(doneText)],
    nextStepText,
    time: "",
    url: "",
  };
}

// ponytail: 시각으로 짝지으므로 같은 역할이 겹쳐 돌면 다른 실행을 고를 수 있다
export function findCardRun(runs: readonly WorkflowRun[], role: Stage, cardTime: string): WorkflowRun | null {
  const roleRuns: RoleRun[] = getRoleRuns(runs).filter((roleRun: RoleRun): boolean => roleRun.role === role && roleRun.run.run_started_at <= cardTime);
  const newestFirst: RoleRun[] = roleRuns.toSorted((left: RoleRun, right: RoleRun): number => right.run.run_started_at.localeCompare(left.run.run_started_at));
  return newestFirst.at(0)?.run ?? null;
}
