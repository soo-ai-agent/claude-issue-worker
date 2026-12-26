import { findPullRequest } from "@/lib/github/branch";
import { getIssueBranch } from "@/config/dashboard";
import { EngineLabel, EngineWorkflow } from "@/config/engine";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { type PersonGuide, findPersonGuide } from "@/features/dashboard/utils/person";
import type { Board } from "@/types/board";
import type { IssueDetail } from "@/types/issue-detail";
import type { Issue } from "@/types/github/issue";
import type { Label } from "@/types/github/label";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { hasPersonReply } from "@/utils/comment-kind";
import { countMinutesSince } from "@/utils/time";

export const STAGE_TEXT: Record<Stage, string> = {
  [Stage.QUEUE]: "시작 전",
  [Stage.WORK]: "작업",
  [Stage.TEST]: "테스트",
  [Stage.REVIEW]: "리뷰",
  [Stage.CI]: "CI 확인",
  [Stage.MERGE]: "병합 대기",
  [Stage.CLOSED]: "닫힘",
  [Stage.PERSON]: "사람 확인 필요",
};

export const MODULE_TEXT: Record<Stage, string> = {
  [Stage.QUEUE]: "착수",
  [Stage.WORK]: "일꾼",
  [Stage.TEST]: "테스터",
  [Stage.REVIEW]: "리뷰어",
  [Stage.CI]: "자동 확인",
  [Stage.MERGE]: "사람",
  [Stage.CLOSED]: "사람",
  [Stage.PERSON]: "사람",
};

export const STAGE_DESCRIPTION: Record<Stage, string> = {
  [Stage.QUEUE]: "claude 라벨이 붙은 이슈를 하나 골라 일꾼에게 넘겨요. 한 번에 한 이슈만 맡겨요.",
  [Stage.WORK]: "코드를 고쳐 브랜치에 올리고 PR 을 만들어요.",
  [Stage.TEST]: "완료 기준으로 테스트를 쓰고 돌려요. 실패하면 일꾼을 다시 불러요.",
  [Stage.REVIEW]: "완료 기준과 구현을 대조해요. 고칠 곳이 있으면 일꾼을 다시 불러요.",
  [Stage.CI]: "PR 의 CI 를 봐요. 실패하면 일꾼에게 고치게 하고, 통과하면 병합 관문을 봐요.",
  [Stage.MERGE]: "관문 결과를 보고 사람이 병합하면 이슈가 닫혀요. 자동 병합을 켜면 관문을 지난 PR 은 엔진이 병합해요.",
  [Stage.CLOSED]: "병합되거나 사람이 닫은 이슈예요. 최근 30개까지 보여요.",
  [Stage.PERSON]: "재작업이 상한(.github/claude.yml 의 CLAUDE_MAX_ROUNDS, 기본 3번)을 넘거나 실행이 실패하면 멈추고 사람을 기다려요.",
};

export const FLOW_STAGES: readonly Stage[] = [
  Stage.QUEUE, Stage.WORK, Stage.TEST, Stage.REVIEW, Stage.CI, Stage.MERGE, Stage.CLOSED,
];

export const ACTIVE_STAGES: readonly Stage[] = [Stage.WORK, Stage.TEST, Stage.REVIEW];

const TEST_WORKFLOW_FILE: string = EngineWorkflow.TEST;
const LIMIT_LABEL: string = EngineLabel.LIMIT;
const WORKING_LABEL: string = EngineLabel.WORKING;
// 엔진(dispatch, cleanup)이 쓰는 시간과 같아야 한다.
const WORKING_MAX_MINUTES: number = 120;

const WORK_BRANCH_PREFIX: string = "claude/issue-";

const STAGE_BY_WORKFLOW_FILE: Record<string, Stage> = {
  [EngineWorkflow.WORK]: Stage.WORK,
  [TEST_WORKFLOW_FILE]: Stage.TEST,
  [EngineWorkflow.REVIEW]: Stage.REVIEW,
};

const STAGE_BY_PULL_REQUEST_LABEL: readonly (readonly [string, Stage])[] = [
  [EngineLabel.PASSED, Stage.MERGE],
  [EngineLabel.CI, Stage.CI],
  [EngineLabel.TESTING, Stage.TEST],
  [EngineLabel.REVIEWING, Stage.REVIEW],
  [EngineLabel.FIXING, Stage.WORK],
];

function getLabelNames(labels: readonly Label[]): string[] {
  return labels.map((label: Label): string => label.name);
}

function getWorkflowFile(run: WorkflowRun): string {
  return run.path.slice(run.path.lastIndexOf("/") + 1);
}

export function findRunRole(run: WorkflowRun): Stage | null {
  return STAGE_BY_WORKFLOW_FILE[getWorkflowFile(run)] ?? null;
}

export function findRunTarget(run: WorkflowRun): string | null {
  const match: RegExpExecArray | null = /(issue|pr) #(\d+)\s*$/i.exec(run.display_title);
  if (match === null) {
    return null;
  }
  return match[1].toLowerCase() === "issue" ? `이슈 #${match[2]}` : `PR #${match[2]}`;
}

export function getPullRequestNumbers(pullRequest: PullRequest | null): number[] {
  if (pullRequest === null) {
    return [];
  }
  return [pullRequest.number];
}

export function isRunOfIssue(run: WorkflowRun, issueNumber: number, prNumbers: readonly number[]): boolean {
  if (!(getWorkflowFile(run) in STAGE_BY_WORKFLOW_FILE)) {
    return false;
  }
  const match: RegExpExecArray | null = /(issue|pr) #(\d+)\s*$/i.exec(run.display_title);
  if (match === null) {
    return false;
  }
  const number: number = Number(match[2]);
  if (match[1].toLowerCase() === "issue") {
    return number === issueNumber;
  }
  return prNumbers.includes(number);
}

export function getIssueTestRuns(runs: readonly WorkflowRun[], issueNumber: number, prNumbers: readonly number[]): WorkflowRun[] {
  return runs.filter((run: WorkflowRun): boolean =>
    getWorkflowFile(run) === TEST_WORKFLOW_FILE && isRunOfIssue(run, issueNumber, prNumbers));
}

export function getIssueStage(issue: Issue, pullRequest: PullRequest | null, runs: readonly WorkflowRun[], hasHumanReply: boolean = false): StageState {
  const state: StageState = getStageWithoutLimit(issue, pullRequest, runs, hasHumanReply);
  const labels: Label[] = [...issue.labels, ...(pullRequest === null ? [] : pullRequest.labels)];
  if (state.progress !== Progress.RUNNING && getLabelNames(labels).includes(LIMIT_LABEL)) {
    const stage: Stage = state.progress === Progress.NEEDS_PERSON ? Stage.WORK : state.stage;
    return { progress: Progress.LIMITED, stage: stage };
  }
  return state;
}

function getStageWithoutLimit(issue: Issue, pullRequest: PullRequest | null, runs: readonly WorkflowRun[], hasHumanReply: boolean): StageState {
  if (issue.state === "closed") {
    return { progress: Progress.WAITING, stage: Stage.CLOSED };
  }
  const prNumbers: number[] = getPullRequestNumbers(pullRequest);
  for (const run of runs) {
    if (run.status !== "completed" && isRunOfIssue(run, issue.number, prNumbers)) {
      return { progress: Progress.RUNNING, stage: STAGE_BY_WORKFLOW_FILE[getWorkflowFile(run)], since: run.run_started_at };
    }
  }

  const issueLabels: string[] = getLabelNames(issue.labels);
  // GitHub 은 라벨을 붙일 때도 updated_at 을 바꾸므로 라벨은 적어도 이만큼 오래됐다.
  const hasWorkingLabel: boolean = issueLabels.includes(WORKING_LABEL);
  const isWorkingLabelTooOld: boolean = hasWorkingLabel && countMinutesSince(issue.updated_at) > WORKING_MAX_MINUTES;
  const isWorking: boolean = hasWorkingLabel && !isWorkingLabelTooOld;
  const workingTooLongState: StageState = { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.WORKING_TOO_LONG };
  if (pullRequest !== null) {
    const pullRequestLabels: string[] = getLabelNames(pullRequest.labels);
    if (pullRequestLabels.includes(EngineLabel.HALTED)) {
      return { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.HALTED };
    }
    for (const [label, stage] of STAGE_BY_PULL_REQUEST_LABEL) {
      if (pullRequestLabels.includes(label)) {
        return { progress: Progress.WAITING, stage: stage };
      }
    }
    if (isWorking) {
      return { progress: Progress.WAITING, stage: Stage.WORK };
    }
    if (isWorkingLabelTooOld) {
      return workingTooLongState;
    }
    return { progress: Progress.WAITING, stage: Stage.TEST };
  }
  if (isWorking) {
    return { progress: Progress.WAITING, stage: Stage.WORK };
  }
  if (isWorkingLabelTooOld) {
    return workingTooLongState;
  }
  if (issueLabels.includes(EngineLabel.SENT) && hasHumanReply) {
    return { progress: Progress.WAITING, stage: Stage.QUEUE };
  }
  if (issueLabels.includes(EngineLabel.SENT)) {
    return { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.NOT_STARTED };
  }
  return { progress: Progress.WAITING, stage: Stage.QUEUE };
}

export function findUnfinishedRun(detail: IssueDetail): WorkflowRun | null {
  const prNumbers: number[] = getPullRequestNumbers(detail.pullRequest);
  const unfinished: WorkflowRun[] = detail.runs.filter((run: WorkflowRun): boolean =>
    run.status !== "completed" && isRunOfIssue(run, detail.issue.number, prNumbers));
  return unfinished.find((run: WorkflowRun): boolean => run.status === "in_progress") ?? unfinished[0] ?? null;
}

export function getDetailStage(detail: IssueDetail): StageState {
  const hasHumanReply: boolean = hasPersonReply(detail.comments);
  if (detail.pullRequest !== null && detail.pullRequest.state === "open") {
    return getIssueStage(detail.issue, detail.pullRequest, detail.runs, hasHumanReply);
  }
  return getIssueStage(detail.issue, null, detail.runs, hasHumanReply);
}

export function makeIssueCards(board: Board): IssueCard[] {
  return board.issues.map((issue: Issue): IssueCard => {
    const pullRequest: PullRequest | null = findPullRequest(board.pullRequests, getIssueBranch(issue.number));
    const hasHumanReply: boolean = board.repliedIssueNumbers.includes(issue.number);
    return { issue: issue, pullRequest: pullRequest, state: getIssueStage(issue, pullRequest, board.runs, hasHumanReply) };
  });
}

export function getPullRequestsWithoutCard(pullRequests: readonly PullRequest[], cards: readonly IssueCard[]): PullRequest[] {
  const linked: Set<number> = new Set(cards.flatMap((card: IssueCard): number[] => getPullRequestNumbers(card.pullRequest)));
  return pullRequests.filter((pullRequest: PullRequest): boolean =>
    pullRequest.head.ref.startsWith(WORK_BRANCH_PREFIX) && !linked.has(pullRequest.number));
}

export function getCardsNeedingPerson(cards: readonly IssueCard[]): IssueCard[] {
  return cards.filter((card: IssueCard): boolean => card.state.progress === Progress.NEEDS_PERSON);
}

export function makeStageSentence(state: StageState): string {
  if (state.progress === Progress.RUNNING) {
    return `${MODULE_TEXT[state.stage]} 실행이 도는 중이에요 (${countMinutesSince(state.since)}분째)`;
  }
  const guide: PersonGuide | null = findPersonGuide(state);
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
