import { EngineLabel } from "@/config/engine";
import { Stage } from "@/features/dashboard/types";
import { getStopTitle } from "@/features/dashboard/utils/comment-title";
import {
  findRunRole,
  findUnfinishedRun,
  getIssueTestRuns,
  getPullRequestNumbers,
} from "@/features/dashboard/utils/issue-runs";
import {
  findQueueCard,
  makeCiCard,
  makeDataLine,
  makePlainLine,
  makeReviewCard,
  makeTestCard,
  makeWorkCard,
  type RelayCard,
  RelayStatus,
} from "@/features/dashboard/utils/relay-card";
import { getLabelNames } from "@/features/dashboard/utils/stage";
import {
  getRoundEndTimes,
  getRoundIndex,
  isTesterCommit,
  mergeAllComments,
} from "@/features/dashboard/utils/work-rounds";
import type { Comment, Commit, WorkflowRun } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import {
  CommentStart,
  isCiFailedComment,
  isRestartOrVerdict,
  isReviewComment,
  isStopComment,
  isTestComment,
} from "@/utils/comment-kind";

export interface RelayRound {
  round: number;
  cards: RelayCard[];
}

export interface RelaySource {
  comments: Comment[];
  commits: Commit[];
  testRuns: WorkflowRun[];
  running: RunningRole | null;
  workingLabelTime: string | null;
  prLabels: string[];
  issueLabels: string[];
  isMerged: boolean;
  isClosed: boolean;
}

interface RunningRole {
  role: Stage;
  run: WorkflowRun;
}

export function makeRelaySource(detail: IssueDetail): RelaySource {
  const { issue, pullRequest } = detail;
  const prNumbers = getPullRequestNumbers(pullRequest);
  const run = findUnfinishedRun(detail.runs, issue.number, prNumbers);
  const role = run === null ? null : findRunRole(run);
  const workingLabelEvent = detail.issueEvents.find(
    (event) =>
      event.event === "labeled" && "label" in event && event.label.name === EngineLabel.WORKING,
  );
  return {
    comments: mergeAllComments(detail),
    commits: detail.commits,
    testRuns: getIssueTestRuns(detail.runs, issue.number, prNumbers),
    running: run === null || role === null ? null : { role, run },
    workingLabelTime: workingLabelEvent?.created_at ?? null,
    prLabels: pullRequest?.state === "open" ? getLabelNames(pullRequest.labels) : [],
    issueLabels: getLabelNames(issue.labels),
    isMerged: pullRequest?.merged_at != null,
    isClosed: issue.state === "closed",
  };
}

export function makeRelayRounds(source: RelaySource): RelayRound[] {
  const roundEndTimes = getRoundEndTimes(source.comments);
  const recordedCards = makeRecordedCards(source, roundEndTimes);
  const cardsWithRunning = addRunningCards(recordedCards, source);
  const cardsWithStops = addStops(cardsWithRunning, source, roundEndTimes);

  const allRounds = cardsWithStops.map((cards, index) => ({ round: index + 1, cards }));
  const rounds = allRounds.filter((round) => round.cards.length > 0);
  return addEndingToLastRound(rounds, source);
}

function makeRecordedCards(source: RelaySource, roundEndTimes: string[]): RelayCard[][] {
  const cardsByRound: RelayCard[][] = [];
  for (let index = 0; index <= roundEndTimes.length; index += 1) {
    const comments = source.comments.filter(
      (comment) => getRoundIndex(roundEndTimes, comment.created_at) === index,
    );
    const commits = source.commits.filter(
      (commit) => getRoundIndex(roundEndTimes, commit.commit.committer.date) === index,
    );
    const queueCard = index === 0 ? findQueueCard(comments, source.workingLabelTime) : null;
    const roleCards = makeRoleCards(comments, commits, source.testRuns);
    cardsByRound.push(queueCard === null ? roleCards : [queueCard, ...roleCards]);
  }
  return cardsByRound;
}

const SKIPPED_TEST_CARD: RelayCard = {
  role: Stage.TEST,
  status: RelayStatus.SKIPPED,
  doneLines: [makePlainLine("테스트 결과가 없어요")],
  nextStepText: "건너뜀 → 리뷰어에게",
  time: null,
  url: null,
};

function makeRoleCards(
  comments: Comment[],
  commits: Commit[],
  testRuns: WorkflowRun[],
): RelayCard[] {
  const workReport = comments.findLast((comment) =>
    comment.body.startsWith(CommentStart.WORK_REPORT),
  );
  const testComment = comments.findLast(isTestComment);
  const reviewComment = comments.findLast(isReviewComment);
  const ciComment = comments.findLast(
    (comment) => isCiFailedComment(comment) || comment.body.startsWith(CommentStart.GATE),
  );

  const testerCommits = commits.filter((commit) => isTesterCommit(commit, testRuns));
  const workerCommits = commits.filter((commit) => {
    const isMergeCommit = commit.commit.message.startsWith("Merge ");
    return !isMergeCommit && !testerCommits.includes(commit);
  });

  const cards: RelayCard[] = [];
  if (workerCommits.length > 0 || workReport !== undefined) {
    const nextStepText = getWorkNextStepText(testComment, reviewComment);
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

function getWorkNextStepText(
  testComment: Comment | undefined,
  reviewComment: Comment | undefined,
): string {
  if (testComment !== undefined) {
    return "마침 → 테스터에게";
  }
  if (reviewComment !== undefined) {
    return "마침 → 리뷰어에게";
  }
  return "마침";
}

function addRunningCards(cardsByRound: RelayCard[][], source: RelaySource): RelayCard[][] {
  const lastCards = cardsByRound[cardsByRound.length - 1];
  const cardsWithRunning = addRunningRole(lastCards, source.running);
  return cardsByRound.with(-1, addWaitingCi(cardsWithRunning, source.prLabels));
}

function addRunningRole(cards: RelayCard[], running: RunningRole | null): RelayCard[] {
  if (running === null) {
    return cards;
  }
  const { role, run } = running;
  const isStarted = run.status === "in_progress";
  const doneText = isStarted ? "실행이 도는 중이에요" : "실행 차례를 기다려요";
  const newCard = { role, doneLines: [makePlainLine(doneText)], time: run.run_started_at };
  const oldCard = cards.find((card) => card.role === role);
  return putCard(cards, {
    ...(oldCard ?? newCard),
    status: RelayStatus.RUNNING,
    nextStepText: "끝나면 다음 역할로",
    url: run.html_url,
  });
}

// CI 는 엔진의 실행이 아니라서 PR 라벨을 보고 도는 줄 안다.
function addWaitingCi(cards: RelayCard[], prLabels: string[]): RelayCard[] {
  const hasCiCard = cards.some((card) => card.role === Stage.CI);
  if (hasCiCard || !prLabels.includes(EngineLabel.CI)) {
    return cards;
  }
  const ciCard = {
    role: Stage.CI,
    status: RelayStatus.RUNNING,
    doneLines: [makePlainLine("CI 결과를 기다려요")],
    nextStepText: "통과하면 병합 관문으로",
    time: null,
    url: null,
  };
  return [...cards, ciCard];
}

function putCard(cards: RelayCard[], newCard: RelayCard): RelayCard[] {
  const index = cards.findIndex((card) => card.role === newCard.role);
  return index === -1 ? [...cards, newCard] : cards.with(index, newCard);
}

// 엔진이 멈춤 코멘트의 ⚠️ 바로 뒤에 적는 말이다. 위에서부터 처음 맞는 줄을 쓰므로 차례를 바꾸지 않는다
const ROLE_BY_STOP_WORD: [string, Stage][] = [
  ["작업", Stage.WORK],
  ["일꾼", Stage.WORK],
  // 「테스터(…)를 띄우지 못했어요」는 테스터가 아니라 일꾼이 남긴 말이다.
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

function addStops(
  cardsByRound: RelayCard[][],
  source: RelaySource,
  roundEndTimes: string[],
): RelayCard[][] {
  const openStops = source.comments.filter(
    (comment) => isStopComment(comment) && !isStopResolved(comment, source),
  );
  let result = cardsByRound;
  for (const stop of openStops) {
    result = addStop(result, getRoundIndex(roundEndTimes, stop.created_at), stop);
  }
  return result;
}

// 일꾼은 멈춤 코멘트 바로 뒤에 같은 실행의 보고를 남기므로 보고는 풀린 표시로 보지 않는다
function isStopResolved(stop: Comment, source: RelaySource): boolean {
  const { comments, running } = source;
  if (running !== null && running.run.run_started_at > stop.created_at) {
    return true;
  }
  const commentsAfterStop = comments.slice(comments.indexOf(stop) + 1);
  return commentsAfterStop.some(isRestartOrVerdict);
}

function addStop(cardsByRound: RelayCard[][], roundIndex: number, stop: Comment): RelayCard[][] {
  const role = findStopRole(stop);
  if (role === null) {
    return addStopToPreviousCard(cardsByRound, stop);
  }

  // 실패로 회차가 끝나자마자 멈췄으면, 빈 새 회차가 아니라 방금 끝난 회차의 카드에 적는다.
  const isRoundEmpty = cardsByRound[roundIndex].length === 0;
  const lastCardBefore = cardsByRound[roundIndex - 1]?.at(-1);
  const isJustEnded = isRoundEmpty && lastCardBefore?.role === role;
  const index = isJustEnded ? roundIndex - 1 : roundIndex;

  const cards = cardsByRound[index];
  const oldCard = cards.find((card) => card.role === role);
  const newCard = { role, doneLines: [], time: stop.created_at };
  const haltedCard = makeHaltedCard(oldCard ?? newCard, stop);
  return cardsByRound.with(index, putCard(cards, haltedCard));
}

function addStopToPreviousCard(cardsByRound: RelayCard[][], stop: Comment): RelayCard[][] {
  const cardsBeforeStop = cardsByRound
    .flat()
    .filter((card) => card.time !== null && card.time <= stop.created_at);
  const previousCard = cardsBeforeStop.at(-1);
  if (previousCard === undefined) {
    return cardsByRound;
  }
  const index = cardsByRound.findIndex((cards) => cards.includes(previousCard));
  const haltedCard = makeHaltedCard(previousCard, stop);
  return cardsByRound.with(index, putCard(cardsByRound[index], haltedCard));
}

function makeHaltedCard(
  card: Pick<RelayCard, "role" | "doneLines" | "time">,
  stop: Comment,
): RelayCard {
  return {
    ...card,
    status: RelayStatus.HALTED,
    doneLines: [...card.doneLines, makeDataLine(getStopTitle(stop.body))],
    nextStepText: "멈춤 → 사람 확인",
    url: stop.html_url,
  };
}

function addEndingToLastRound(rounds: RelayRound[], source: RelaySource): RelayRound[] {
  const lastRound = rounds.at(-1);
  if (lastRound === undefined) {
    return rounds;
  }
  return rounds.with(-1, { ...lastRound, cards: addEnding(lastRound.cards, source) });
}

function addEnding(cards: RelayCard[], source: RelaySource): RelayCard[] {
  const lastCard = cards[cards.length - 1];
  const isLimited =
    source.prLabels.includes(EngineLabel.LIMIT) || source.issueLabels.includes(EngineLabel.LIMIT);
  if (isLimited && !source.isClosed) {
    return cards.with(-1, {
      ...lastCard,
      status: RelayStatus.WAITING,
      doneLines: [...lastCard.doneLines, makePlainLine("사용량 한도에 걸렸어요")],
      nextStepText: "한도가 풀리면 다시 돌아요",
    });
  }
  const personCard = findPersonCard(source, lastCard);
  return personCard === null ? cards : [...cards, personCard];
}

function findPersonCard(source: RelaySource, lastCard: RelayCard): RelayCard | null {
  if (source.isMerged) {
    return makePersonCard(RelayStatus.DONE, "PR 을 병합했어요", "끝");
  }
  if (source.isClosed) {
    return makePersonCard(RelayStatus.DONE, "이슈를 닫았어요", "끝");
  }
  if (lastCard.role === Stage.QUEUE || source.running !== null) {
    return null;
  }
  if (source.prLabels.includes(EngineLabel.HALTED) || lastCard.status === RelayStatus.HALTED) {
    const doneText = "멈춘 이유를 보고 이어 가야 해요";
    return makePersonCard(RelayStatus.WAITING, doneText, "확인하면 다시 착수");
  }
  if (source.prLabels.includes(EngineLabel.PASSED)) {
    return makePersonCard(RelayStatus.WAITING, "PR 병합을 기다려요", "병합하면 끝");
  }
  return null;
}

function makePersonCard(status: RelayStatus, doneText: string, nextStepText: string): RelayCard {
  return {
    role: Stage.PERSON,
    status,
    doneLines: [makePlainLine(doneText)],
    nextStepText,
    time: null,
    url: null,
  };
}

// ponytail: 시각으로 짝지으므로 같은 역할이 겹쳐 돌면 다른 실행을 고를 수 있다.
export function findCardRun(
  runs: WorkflowRun[],
  role: Stage,
  cardTime: string | null,
): WorkflowRun | null {
  if (cardTime === null) {
    return null;
  }
  const runsBeforeCard = runs.filter(
    (run) => findRunRole(run) === role && run.run_started_at <= cardTime,
  );
  const newestFirst = runsBeforeCard.toSorted((left, right) =>
    right.run_started_at.localeCompare(left.run_started_at),
  );
  return newestFirst[0] ?? null;
}
