// 이슈의 「역할별 처리 기록」을 만든다. 착수부터 병합까지 누가 무엇을 했는지 회차마다 카드로 늘어놓는다.
// 읽는 차례: 재료 모으기 → 카드 만드는 다섯 걸음(makeRelayRounds) → 걸음마다 쓰는 함수.
// 카드 한 장의 모양과, 코멘트를 카드로 바꾸는 법은 relay-card.ts 에 있다.
import { EngineLabel } from "@/config/engine";
import { Stage } from "@/features/dashboard/types";
import {
  findQueueCard,
  getFirstLine,
  makeCiCard,
  makeDataLine,
  makePlainLine,
  makeReviewCard,
  makeTestCard,
  makeWorkCard,
  type RelayCard,
  RelayStatus,
} from "@/features/dashboard/utils/relay-card";
import {
  findRunRole,
  findUnfinishedRun,
  getIssueTestRuns,
  getLabelNames,
  getPullRequestNumbers,
} from "@/features/dashboard/utils/stage";
import {
  getRoundIndex,
  isTesterCommit,
  mergeAllComments,
} from "@/features/dashboard/utils/work-rounds";
import type { Comment, Commit, WorkflowRun } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import {
  CommentStart,
  isCiFailedComment,
  isFailedVerdict,
  isReviewComment,
  isStopComment,
  isTestComment,
} from "@/utils/comment-kind";

// 카드의 모양을 이 파일에서 가져다 쓰는 화면이 있어 함께 내보낸다.
export {
  RELAY_STATUS_TEXT,
  type RelayCard,
  RelayStatus,
} from "@/features/dashboard/utils/relay-card";

// 회차: 일꾼이 만들거나 고친 것을 테스터, 리뷰어, CI 가 한 번씩 보는 묶음
export interface RelayRound {
  round: number;
  cards: RelayCard[];
}

// ── 재료 모으기 ─────────────────────────────────────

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

export interface RunningRole {
  role: Stage;
  run: WorkflowRun;
}

export function makeRelaySource(detail: IssueDetail): RelaySource {
  const { issue, pullRequest } = detail;
  const run = findUnfinishedRun(detail);
  const role = run === null ? null : findRunRole(run);
  const workingLabelEvent = detail.issueEvents.find(
    (event) =>
      event.event === "labeled" && "label" in event && event.label.name === EngineLabel.WORKING,
  );
  return {
    comments: mergeAllComments(detail),
    commits: detail.commits,
    testRuns: getIssueTestRuns(detail.runs, issue.number, getPullRequestNumbers(pullRequest)),
    running: run === null || role === null ? null : { role, run },
    workingLabelTime: workingLabelEvent?.created_at ?? null,
    prLabels: pullRequest?.state === "open" ? getLabelNames(pullRequest.labels) : [],
    issueLabels: getLabelNames(issue.labels),
    isMerged: pullRequest?.merged_at != null,
    isClosed: issue.state === "closed",
  };
}

// ── 카드 만드는 다섯 걸음 ───────────────────────────

export function makeRelayRounds(source: RelaySource): RelayRound[] {
  // 1. 회차를 나눈다. 테스트, 리뷰, CI 가 실패하면 회차가 끝나고, 일꾼이 고치는 다음 회차가 시작된다.
  const roundEnds = source.comments.filter(
    (comment) => isFailedVerdict(comment) || isCiFailedComment(comment),
  );
  const roundEndTimes = roundEnds.map((comment) => comment.created_at);
  const lastIndex = roundEndTimes.length;

  // 2. 회차마다 그동안의 코멘트와 커밋으로 카드를 만든다.
  let cardsByRound: RelayCard[][] = [];
  for (let index = 0; index <= lastIndex; index += 1) {
    const comments = source.comments.filter(
      (comment) => getRoundIndex(roundEndTimes, comment.created_at) === index,
    );
    const commits = source.commits.filter(
      (commit) => getRoundIndex(roundEndTimes, commit.commit.committer.date) === index,
    );
    // 착수는 첫 회차에만 있다.
    const queueCard = index === 0 ? findQueueCard(comments, source.workingLabelTime) : null;
    const roleCards = makeRoleCards(comments, commits, source.testRuns);
    cardsByRound.push(queueCard === null ? roleCards : [queueCard, ...roleCards]);
  }

  // 3. 마지막 회차에 지금 도는 역할을 「진행 중」으로 보여 준다.
  const cardsWithRunning = addRunningRole(cardsByRound[lastIndex], source.running);
  cardsByRound[lastIndex] = addWaitingCi(cardsWithRunning, source.prLabels);

  // 4. ⚠️ 코멘트마다 멈춘 역할의 카드를 「멈춤」으로 바꾼다.
  for (const stop of source.comments.filter(isStopComment)) {
    const roundIndex = getRoundIndex(roundEndTimes, stop.created_at);
    cardsByRound = addStop(cardsByRound, roundIndex, stop);
  }

  // 5. 카드가 없는 회차를 빼고, 마지막 회차의 끝에 사람이 할 일을 붙인다.
  const rounds = cardsByRound
    .map((cards, index) => ({ round: index + 1, cards }))
    .filter((round) => round.cards.length > 0);
  const lastRound = rounds.at(-1);
  if (lastRound !== undefined) {
    lastRound.cards = addEnding(lastRound.cards, source);
  }
  return rounds;
}

// ── 걸음 2: 회차 하나의 카드 ────────────────────────

// 일꾼, 테스터, 리뷰어, CI 차례로 놓는다. 한 일이 없는 역할은 카드가 없다.
function makeRoleCards(
  comments: Comment[],
  commits: Commit[],
  testRuns: WorkflowRun[],
): RelayCard[] {
  // 한 역할이 코멘트를 여러 번 남겼으면 마지막 것만 쓴다.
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
    // 기준 브랜치를 합친 커밋은 일꾼의 커밋으로 세지 않는다.
    const isMergeCommit = commit.commit.message.startsWith("Merge ");
    return !isMergeCommit && !testerCommits.includes(commit);
  });

  const cards: RelayCard[] = [];
  if (workerCommits.length > 0 || workReport !== undefined) {
    let nextStepText = "마침";
    if (testComment !== undefined) {
      nextStepText = "마침 → 테스터에게";
    } else if (reviewComment !== undefined) {
      nextStepText = "마침 → 리뷰어에게";
    }
    cards.push(makeWorkCard(workerCommits, workReport, nextStepText));
  }
  if (testComment !== undefined) {
    cards.push(makeTestCard(testComment, testerCommits.length));
  } else if (reviewComment !== undefined) {
    // 테스트 없이 리뷰를 했으면 테스터를 건너뛴 것이다.
    cards.push({
      role: Stage.TEST,
      status: RelayStatus.SKIPPED,
      doneLines: [makePlainLine("테스트 결과가 없어요")],
      nextStepText: "건너뜀 → 리뷰어에게",
      time: null,
      url: null,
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

// ── 걸음 3: 지금 도는 역할 ──────────────────────────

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

// 같은 역할의 카드가 있으면 그 자리에 바꿔 넣고, 없으면 맨 뒤에 놓는다.
function putCard(cards: RelayCard[], newCard: RelayCard): RelayCard[] {
  const index = cards.findIndex((card) => card.role === newCard.role);
  return index === -1 ? [...cards, newCard] : cards.with(index, newCard);
}

// ── 걸음 4: 멈춘 역할 ───────────────────────────────

// 멈춤 코멘트의 ⚠️ 바로 뒤에 오는 말로 누가 멈췄는지 안다. 위에서부터 보고 처음 맞는 줄을 쓴다.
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

// 누가 멈췄는지 적혀 있지 않으면 멈추기 바로 앞의 카드로 본다.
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
  const reason = getFirstLine(stop.body).replace(/^⚠️\s*/, "");
  return {
    ...card,
    status: RelayStatus.HALTED,
    doneLines: [...card.doneLines, makeDataLine(reason)],
    nextStepText: "멈춤 → 사람 확인",
    url: stop.html_url,
  };
}

// ── 걸음 5: 마지막에 사람이 할 일 ───────────────────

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
  if (lastCard.role === Stage.QUEUE) {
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

// ── 카드의 「로그」 링크 ─────────────────────────────

// 카드 시각보다 먼저 시작한 그 역할의 실행 가운데 가장 늦게 시작한 것을 고른다.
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
