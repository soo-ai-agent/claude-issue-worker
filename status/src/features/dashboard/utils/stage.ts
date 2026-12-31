import type { PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import { getIssueBranch } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { findRunRole, findUnfinishedRun, getPullRequestNumbers } from "@/features/dashboard/utils/issue-runs";
import { findPersonGuide, isWaitingForMerge } from "@/features/dashboard/utils/person";
import { findPullRequest } from "@/lib/github/branch";
import type { Issue } from "@/types/github/issue";
import type { Label } from "@/types/github/label";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Board } from "@/types/board";
import type { IssueDetail } from "@/types/issue-detail";
import { hasPersonReply } from "@/utils/comment-kind";
import { countMinutesSince } from "@/utils/time";

export const STAGE_TEXT: Record<Stage, string> = {
  [Stage.QUEUE]: "시작 전",
  [Stage.WORK]: "작업",
  [Stage.TEST]: "테스트",
  [Stage.REVIEW]: "리뷰",
  [Stage.CI]: "자동 검사",
  [Stage.MERGE]: "병합 대기",
  [Stage.CLOSED]: "닫힘",
  [Stage.PERSON]: "사람 확인",
};

export const ROLE_TEXT: Record<Stage, string> = {
  [Stage.QUEUE]: "착수",
  [Stage.WORK]: "일꾼",
  [Stage.TEST]: "테스터",
  [Stage.REVIEW]: "리뷰어",
  [Stage.CI]: "지켜보기",
  [Stage.MERGE]: "사람",
  [Stage.CLOSED]: "사람",
  [Stage.PERSON]: "사람",
};

export const STAGE_DESCRIPTION: Record<Stage, string> = {
  [Stage.QUEUE]: "claude 라벨이 붙은 이슈를 하나 골라 일꾼에게 넘겨요. 한 번에 한 이슈만 맡겨요.",
  [Stage.WORK]: "코드를 고쳐 브랜치에 올리고 PR 을 만들어요.",
  [Stage.TEST]: "완료 기준으로 테스트를 쓰고 돌려요. 실패하면 일꾼을 다시 불러요.",
  [Stage.REVIEW]: "완료 기준과 구현을 대조해요. 고칠 곳이 있으면 일꾼을 다시 불러요.",
  [Stage.CI]: "PR 의 자동 검사를 봐요. 실패하면 일꾼에게 고치게 하고, 통과하면 병합 관문을 봐요.",
  [Stage.MERGE]: "관문 결과를 보고 사람이 병합하면 이슈가 닫혀요. 자동 병합을 켜면 관문을 지난 PR 은 엔진이 병합해요.",
  [Stage.CLOSED]: "병합되거나 사람이 닫은 이슈예요. 최근 30개까지 보여요.",
  [Stage.PERSON]: "테스트 실패나 리뷰 지적이 「설정 › 이슈 자동화 › 다시 고치기」에서 정한 횟수(기본 3번)에 닿거나 실행이 실패하면 멈추고 사람을 기다려요.",
};

// 엔진의 차례(docs/flow.md 「한눈에 보기」)와 같아야 한다
export const NEXT_TEXT: Partial<Record<Stage, string>> = {
  [Stage.QUEUE]: "차례가 오면 일꾼이 코드를 고치기 시작해요. 한 번에 한 이슈만 맡아요.",
  [Stage.WORK]: "일꾼이 고친 코드를 올리면 테스트(테스터가 없으면 리뷰)로 넘어가요.",
  [Stage.TEST]: "통과하면 리뷰로 넘어가고, 실패하면 일꾼이 다시 고쳐요.",
  [Stage.REVIEW]: "통과하면 자동 검사로 넘어가고, 고칠 점이 있으면 일꾼이 다시 고쳐요.",
  [Stage.CI]: "자동 검사를 통과하면 병합만 남고, 실패하면 일꾼이 다시 고쳐요.",
};

export const FLOW_STAGES: Stage[] = [Stage.QUEUE, Stage.WORK, Stage.TEST, Stage.REVIEW, Stage.CI, Stage.MERGE, Stage.CLOSED];

export function getIssueStage(issue: Issue, pullRequest: PullRequest | null, runs: readonly WorkflowRun[], hasReply: boolean = false): StageState {
  if (issue.state === "closed") {
    return { progress: Progress.WAITING, stage: Stage.CLOSED };
  }

  const prNumbers: number[] = getPullRequestNumbers(pullRequest);
  const run: WorkflowRun | null = findUnfinishedRun(runs, issue.number, prNumbers);
  const role: Stage | null = run === null ? null : findRunRole(run);
  if (run !== null && role !== null) {
    const since: string | null = run.status === "in_progress" ? run.run_started_at : null;
    return { progress: Progress.RUNNING, stage: role, since };
  }

  const state: StageState = getStageByLabels(issue, pullRequest, hasReply);
  const allLabels: string[] = [...getLabelNames(issue.labels), ...getLabelNames(pullRequest?.labels ?? [])];
  if (!allLabels.includes(EngineLabel.LIMIT)) {
    return state;
  }
  // 한도로 쉬는 이슈는 한도가 풀리면 스스로 이어 가므로 사람을 부르지 않는다.
  const stage: Stage = state.progress === Progress.NEEDS_PERSON ? Stage.WORK : state.stage;
  return { progress: Progress.LIMITED, stage };
}

// 라벨이 여럿일 수 있어 위에서부터 처음 맞는 줄을 쓴다
const STAGE_BY_PULL_REQUEST_LABEL: [string, Stage][] = [
  [EngineLabel.PASSED, Stage.MERGE],
  [EngineLabel.CI, Stage.CI],
  [EngineLabel.TESTING, Stage.TEST],
  [EngineLabel.REVIEWING, Stage.REVIEW],
  [EngineLabel.FIXING, Stage.WORK],
];

// 엔진(dispatch, cleanup)이 쓰는 시간과 같아야 한다.
const WORKING_MAX_MINUTES: number = 120;

function getStageByLabels(issue: Issue, pullRequest: PullRequest | null, hasReply: boolean): StageState {
  const prLabels: string[] = getLabelNames(pullRequest?.labels ?? []);
  if (prLabels.includes(EngineLabel.HALTED)) {
    return makePersonState(PersonCause.HALTED);
  }
  for (const [label, stage] of STAGE_BY_PULL_REQUEST_LABEL) {
    if (prLabels.includes(label)) {
      return { progress: Progress.WAITING, stage };
    }
  }

  const issueLabels: string[] = getLabelNames(issue.labels);
  if (issueLabels.includes(EngineLabel.WORKING)) {
    // GitHub 은 라벨을 붙일 때도 updated_at 을 바꾸므로 라벨은 적어도 이만큼 오래됐다.
    if (countMinutesSince(issue.updated_at) > WORKING_MAX_MINUTES) {
      return makePersonState(PersonCause.WORKING_TOO_LONG);
    }
    return { progress: Progress.WAITING, stage: Stage.WORK };
  }
  if (pullRequest !== null) {
    return { progress: Progress.WAITING, stage: Stage.TEST };
  }
  if (issueLabels.includes(EngineLabel.SENT) && !hasReply) {
    return makePersonState(PersonCause.NOT_STARTED);
  }
  return { progress: Progress.WAITING, stage: Stage.QUEUE };
}

function makePersonState(cause: PersonCause): StageState {
  return { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause };
}

export function getLabelNames(labels: readonly Label[]): string[] {
  return labels.map((label: Label): string => label.name);
}

export function getDetailStage(detail: IssueDetail): StageState {
  const openPullRequest: PullRequest | null = detail.pullRequest?.state === "open" ? detail.pullRequest : null;
  const hasReply: boolean = hasPersonReply(detail.comments);
  return getIssueStage(detail.issue, openPullRequest, detail.runs, hasReply);
}

export function makeStageSentence(state: StageState): string {
  if (state.progress === Progress.RUNNING) {
    if (state.since === null) {
      return `${ROLE_TEXT[state.stage]} 실행이 차례를 기다려요`;
    }
    return `${ROLE_TEXT[state.stage]} 실행이 도는 중이에요 (${countMinutesSince(state.since)}분째)`;
  }
  const guide: PersonGuide | null = findPersonGuide(state);
  if (guide !== null) {
    return guide.whatHappened;
  }
  if (state.stage === Stage.CI) {
    return "리뷰를 통과했어요. 자동 검사와 병합 관문을 기다려요";
  }
  if (state.stage === Stage.CLOSED) {
    return "닫혔어요";
  }
  if (state.stage === Stage.QUEUE) {
    return "착수를 기다려요";
  }
  return `${STAGE_TEXT[state.stage]} 단계에서 다음 실행을 기다려요`;
}

export function makeIssueCards(board: Board): IssueCard[] {
  return board.issues.map((issue: Issue) => {
    const pullRequest: PullRequest | null = findPullRequest(board.pullRequests, getIssueBranch(issue.number));
    const hasReply: boolean = board.repliedIssueNumbers.includes(issue.number);
    const state: StageState = getIssueStage(issue, pullRequest, board.runs, hasReply);
    return { issue, pullRequest, state };
  });
}

export function isPersonTurn(state: StageState): boolean {
  return state.progress === Progress.NEEDS_PERSON || isWaitingForMerge(state);
}

export function getPersonTodoCandidates(cards: readonly IssueCard[]): IssueCard[] {
  const candidates: IssueCard[] = cards.filter((card: IssueCard): boolean => isPersonTurn(card.state));
  const stoppedCards: IssueCard[] = candidates.filter((card: IssueCard): boolean => !isWaitingForMerge(card.state));
  const mergeCards: IssueCard[] = candidates.filter((card: IssueCard): boolean => isWaitingForMerge(card.state));
  return [...stoppedCards, ...mergeCards];
}

export function getPullRequestsWithoutCard(pullRequests: readonly PullRequest[], cards: readonly IssueCard[]): PullRequest[] {
  const numbersWithCard: (number | undefined)[] = cards.map((card: IssueCard): number | undefined => card.pullRequest?.number);
  return pullRequests.filter((pullRequest: PullRequest): boolean => {
    const isWorkerBranch: boolean = pullRequest.head.ref.startsWith("claude/issue-");
    return isWorkerBranch && !numbersWithCard.includes(pullRequest.number);
  });
}
