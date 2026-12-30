// 이슈가 지금 어느 단계(시작 전, 작업, 테스트, …)에 있는지 정한다.
// 읽는 차례: 단계의 이름 → 이슈의 단계 → 단계를 말하는 문장 → 이슈 카드 → 실행이 어느 이슈의 것인지
import { getIssueBranch } from "@/config/dashboard";
import { EngineLabel, EngineWorkflow } from "@/config/engine";
import {
  type IssueCard,
  PersonCause,
  Progress,
  Stage,
  type StageState,
} from "@/features/dashboard/types";
import { findPersonGuide } from "@/features/dashboard/utils/person";
import { findPullRequest } from "@/lib/github/branch";
import type { Issue, Label, PullRequest, WorkflowRun } from "@/types/github";
import type { Board, IssueDetail } from "@/types/shared";
import { hasPersonReply } from "@/utils/comment-kind";
import { countMinutesSince } from "@/utils/time";

// ── 단계의 이름과 설명 ──────────────────────────────

// 단계의 이름
export const STAGE_TEXT: Record<Stage, string> = {
  [Stage.QUEUE]: "시작 전",
  [Stage.WORK]: "작업",
  [Stage.TEST]: "테스트",
  [Stage.REVIEW]: "리뷰",
  [Stage.CI]: "자동 검사",
  [Stage.MERGE]: "병합 대기",
  [Stage.CLOSED]: "닫힘",
  [Stage.PERSON]: "사람 확인 필요",
};

// 그 단계를 맡은 역할의 이름
export const MODULE_TEXT: Record<Stage, string> = {
  [Stage.QUEUE]: "착수",
  [Stage.WORK]: "일꾼",
  [Stage.TEST]: "테스터",
  [Stage.REVIEW]: "리뷰어",
  [Stage.CI]: "지켜보기",
  [Stage.MERGE]: "사람",
  [Stage.CLOSED]: "사람",
  [Stage.PERSON]: "사람",
};

// 그 단계에서 하는 일
export const STAGE_DESCRIPTION: Record<Stage, string> = {
  [Stage.QUEUE]: "claude 라벨이 붙은 이슈를 하나 골라 일꾼에게 넘겨요. 한 번에 한 이슈만 맡겨요.",
  [Stage.WORK]: "코드를 고쳐 브랜치에 올리고 PR 을 만들어요.",
  [Stage.TEST]: "완료 기준으로 테스트를 쓰고 돌려요. 실패하면 일꾼을 다시 불러요.",
  [Stage.REVIEW]: "완료 기준과 구현을 대조해요. 고칠 곳이 있으면 일꾼을 다시 불러요.",
  [Stage.CI]: "PR 의 CI 를 봐요. 실패하면 일꾼에게 고치게 하고, 통과하면 병합 관문을 봐요.",
  [Stage.MERGE]:
    "관문 결과를 보고 사람이 병합하면 이슈가 닫혀요. 자동 병합을 켜면 관문을 지난 PR 은 엔진이 병합해요.",
  [Stage.CLOSED]: "병합되거나 사람이 닫은 이슈예요. 최근 30개까지 보여요.",
  [Stage.PERSON]:
    "테스트 실패나 리뷰 지적이 「설정 › 이슈 자동화 › 다시 고치기」에서 정한 횟수(기본 3번)에 닿거나 실행이 실패하면 멈추고 사람을 기다려요.",
};

// 그 단계가 끝나면 일어나는 일. 엔진의 차례(docs/flow.md 「한눈에 보기」)와 같아야 한다.
// 사람 차례인 단계와 닫힘은 적지 않는다. 사람 차례에는 할 일 안내(person.ts)가 다음을 말한다.
export const NEXT_TEXT: Partial<Record<Stage, string>> = {
  [Stage.QUEUE]: "차례가 오면 일꾼이 코드를 고치기 시작해요. 한 번에 한 이슈만 맡아요.",
  [Stage.WORK]: "일꾼이 고친 코드를 올리면 테스트로 넘어가요.",
  [Stage.TEST]: "통과하면 리뷰로 넘어가고, 실패하면 일꾼이 다시 고쳐요.",
  [Stage.REVIEW]: "통과하면 자동 검사로 넘어가고, 고칠 점이 있으면 일꾼이 다시 고쳐요.",
  [Stage.CI]: "자동 검사를 통과하면 병합만 남고, 실패하면 일꾼이 다시 고쳐요.",
};

// 「흐름」 화면에 왼쪽부터 놓는 차례
export const FLOW_STAGES: Stage[] = [
  Stage.QUEUE,
  Stage.WORK,
  Stage.TEST,
  Stage.REVIEW,
  Stage.CI,
  Stage.MERGE,
  Stage.CLOSED,
];

export const ACTIVE_STAGES: Stage[] = [Stage.WORK, Stage.TEST, Stage.REVIEW];

// ── 이슈가 지금 어느 단계인가 ───────────────────────

// 닫혔는지, 도는 실행이 있는지, 사용량 한도로 쉬는지 차례로 보고, 모두 아니면 라벨로 정한다.
export function getIssueStage(
  issue: Issue,
  pullRequest: PullRequest | null,
  runs: WorkflowRun[],
  hasHumanReply: boolean = false,
): StageState {
  if (issue.state === "closed") {
    return { progress: Progress.WAITING, stage: Stage.CLOSED };
  }

  const prNumbers = getPullRequestNumbers(pullRequest);
  const run = runs.find(
    (item) => item.status !== "completed" && isRunOfIssue(item, issue.number, prNumbers),
  );
  if (run !== undefined) {
    const stage = STAGE_BY_WORKFLOW_FILE[getWorkflowFile(run)];
    return { progress: Progress.RUNNING, stage, since: run.run_started_at };
  }

  const state = getStageByLabels(issue, pullRequest, hasHumanReply);
  const allLabels = [...getLabelNames(issue.labels), ...getLabelNames(pullRequest?.labels ?? [])];
  if (!allLabels.includes(EngineLabel.LIMIT)) {
    return state;
  }
  // 한도로 쉬는 이슈는 한도가 풀리면 스스로 이어 가므로 사람을 부르지 않는다.
  const stage = state.progress === Progress.NEEDS_PERSON ? Stage.WORK : state.stage;
  return { progress: Progress.LIMITED, stage };
}

// PR 라벨마다 어느 단계인가. 위에서부터 보고 처음 맞는 줄을 쓴다.
const STAGE_BY_PULL_REQUEST_LABEL: [string, Stage][] = [
  [EngineLabel.PASSED, Stage.MERGE],
  [EngineLabel.CI, Stage.CI],
  [EngineLabel.TESTING, Stage.TEST],
  [EngineLabel.REVIEWING, Stage.REVIEW],
  [EngineLabel.FIXING, Stage.WORK],
];

// 엔진(dispatch, cleanup)이 쓰는 시간과 같아야 한다.
const WORKING_MAX_MINUTES = 120;

// PR 라벨을 먼저 보고, 맞는 것이 없으면 이슈 라벨을 본다.
function getStageByLabels(
  issue: Issue,
  pullRequest: PullRequest | null,
  hasHumanReply: boolean,
): StageState {
  const prLabels = getLabelNames(pullRequest?.labels ?? []);
  if (prLabels.includes(EngineLabel.HALTED)) {
    return makeNeedsPerson(PersonCause.HALTED);
  }
  for (const [label, stage] of STAGE_BY_PULL_REQUEST_LABEL) {
    if (prLabels.includes(label)) {
      return { progress: Progress.WAITING, stage };
    }
  }

  const issueLabels = getLabelNames(issue.labels);
  if (issueLabels.includes(EngineLabel.WORKING)) {
    // GitHub 은 라벨을 붙일 때도 updated_at 을 바꾸므로 라벨은 적어도 이만큼 오래됐다.
    if (countMinutesSince(issue.updated_at) > WORKING_MAX_MINUTES) {
      return makeNeedsPerson(PersonCause.WORKING_TOO_LONG);
    }
    return { progress: Progress.WAITING, stage: Stage.WORK };
  }
  if (pullRequest !== null) {
    return { progress: Progress.WAITING, stage: Stage.TEST };
  }
  // 착수는 했는데 일꾼도 PR 도 없고 사람의 답도 없으면 멈춰 있는 것이다.
  if (issueLabels.includes(EngineLabel.SENT) && !hasHumanReply) {
    return makeNeedsPerson(PersonCause.NOT_STARTED);
  }
  return { progress: Progress.WAITING, stage: Stage.QUEUE };
}

function makeNeedsPerson(cause: PersonCause): StageState {
  return { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause };
}

export function getLabelNames(labels: Label[]): string[] {
  return labels.map((label) => label.name);
}

// 이슈 화면에서 쓴다. 닫힌 PR 은 없는 것으로 본다.
export function getDetailStage(detail: IssueDetail): StageState {
  const openPullRequest = detail.pullRequest?.state === "open" ? detail.pullRequest : null;
  const hasHumanReply = hasPersonReply(detail.comments);
  return getIssueStage(detail.issue, openPullRequest, detail.runs, hasHumanReply);
}

// ── 단계를 말하는 한 문장 ───────────────────────────

export function makeStageSentence(state: StageState): string {
  if (state.progress === Progress.RUNNING) {
    return `${MODULE_TEXT[state.stage]} 실행이 도는 중이에요 (${countMinutesSince(state.since)}분째)`;
  }
  const guide = findPersonGuide(state);
  if (guide !== null) {
    return guide.whatHappened;
  }
  if (state.stage === Stage.CI) {
    return "리뷰를 통과했어요. CI 와 병합 관문을 기다려요";
  }
  if (state.stage === Stage.CLOSED) {
    return "닫혔어요";
  }
  if (state.stage === Stage.QUEUE) {
    return "착수를 기다려요";
  }
  return `${STAGE_TEXT[state.stage]} 단계에서 다음 실행을 기다려요`;
}

// ── 보드의 이슈 카드 ────────────────────────────────

export function makeIssueCards(board: Board): IssueCard[] {
  return board.issues.map((issue) => {
    const pullRequest = findPullRequest(board.pullRequests, getIssueBranch(issue.number));
    const hasHumanReply = board.repliedIssueNumbers.includes(issue.number);
    const state = getIssueStage(issue, pullRequest, board.runs, hasHumanReply);
    return { issue, pullRequest, state };
  });
}

// 통과해서 사람의 병합만 남았는가. 한도로 쉬는 이슈는 진행이 「한도 대기」라 여기에 들지 않는다.
export function isWaitingForMerge(state: StageState): boolean {
  return state.progress === Progress.WAITING && state.stage === Stage.MERGE;
}

// 사람이 나설 차례인가. 「내가 할 일」에 드는 조건(아래 getCardsNeedingPerson)과 같아야 한다.
export function isPersonTurn(state: StageState): boolean {
  return state.progress === Progress.NEEDS_PERSON || isWaitingForMerge(state);
}

// 「내가 할 일」에 드는 카드. 멈춰서 사람을 기다리는 것을 앞에, 병합만 남은 것을 뒤에 둔다.
// 홈, 이슈의 「내가 할 일」 탭, 「지금」 띠가 모두 이 함수로 세어 같은 수를 보여 준다.
export function getCardsNeedingPerson(cards: IssueCard[]): IssueCard[] {
  const stoppedCards = cards.filter((card) => card.state.progress === Progress.NEEDS_PERSON);
  const mergeCards = cards.filter((card) => isWaitingForMerge(card.state));
  return [...stoppedCards, ...mergeCards];
}

// 일꾼이 만든 PR 가운데 보드에 이슈 카드가 없는 것
export function getPullRequestsWithoutCard(
  pullRequests: PullRequest[],
  cards: IssueCard[],
): PullRequest[] {
  const numbersWithCard = cards.map((card) => card.pullRequest?.number);
  return pullRequests.filter((pullRequest) => {
    const isWorkerBranch = pullRequest.head.ref.startsWith("claude/issue-");
    return isWorkerBranch && !numbersWithCard.includes(pullRequest.number);
  });
}

// ── 실행(run)은 어느 역할이 어느 이슈에서 돈 것인가 ─

const STAGE_BY_WORKFLOW_FILE: Record<string, Stage> = {
  [EngineWorkflow.WORK]: Stage.WORK,
  [EngineWorkflow.TEST]: Stage.TEST,
  [EngineWorkflow.REVIEW]: Stage.REVIEW,
};

// 예: 「.github/workflows/claude-work.yml」 → 「claude-work.yml」
function getWorkflowFile(run: WorkflowRun): string {
  return run.path.slice(run.path.lastIndexOf("/") + 1);
}

export function findRunRole(run: WorkflowRun): Stage | null {
  return STAGE_BY_WORKFLOW_FILE[getWorkflowFile(run)] ?? null;
}

// 실행 이름의 끝. 예: 「claude-work code issue #5」, 「claude-test PR #10」
const RUN_TARGET = /(issue|pr) #(\d+)\s*$/i;

export function findRunTarget(run: WorkflowRun): string | null {
  const match = RUN_TARGET.exec(run.display_title);
  if (match === null) {
    return null;
  }
  const [, kind, number] = match;
  return kind.toLowerCase() === "issue" ? `이슈 #${number}` : `PR #${number}`;
}

export function isRunOfIssue(run: WorkflowRun, issueNumber: number, prNumbers: number[]): boolean {
  const match = RUN_TARGET.exec(run.display_title);
  if (match === null || findRunRole(run) === null) {
    return false;
  }
  const [, kind, numberText] = match;
  const number = Number(numberText);
  if (kind.toLowerCase() === "issue") {
    return number === issueNumber;
  }
  return prNumbers.includes(number);
}

export function getPullRequestNumbers(pullRequest: PullRequest | null): number[] {
  return pullRequest === null ? [] : [pullRequest.number];
}

export function getIssueTestRuns(
  runs: WorkflowRun[],
  issueNumber: number,
  prNumbers: number[],
): WorkflowRun[] {
  return runs.filter(
    (run) => findRunRole(run) === Stage.TEST && isRunOfIssue(run, issueNumber, prNumbers),
  );
}

// 이슈의 아직 끝나지 않은 실행. 차례를 기다리는 것보다 도는 것을 먼저 고른다.
export function findUnfinishedRun(detail: IssueDetail): WorkflowRun | null {
  const prNumbers = getPullRequestNumbers(detail.pullRequest);
  const unfinishedRuns = detail.runs.filter(
    (run) => run.status !== "completed" && isRunOfIssue(run, detail.issue.number, prNumbers),
  );
  const activeRun = unfinishedRuns.find((run) => run.status === "in_progress");
  return activeRun ?? unfinishedRuns[0] ?? null;
}
