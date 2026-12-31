import { EngineWorkflow } from "@/config/engine";
import { Stage } from "@/features/dashboard/types/stage";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";

const STAGE_BY_WORKFLOW_FILE: Record<string, Stage> = {
  [EngineWorkflow.WORK]: Stage.WORK,
  [EngineWorkflow.TEST]: Stage.TEST,
  [EngineWorkflow.REVIEW]: Stage.REVIEW,
};

function getWorkflowFile(run: WorkflowRun): string {
  return run.path.slice(run.path.lastIndexOf("/") + 1);
}

export function findRunRole(run: WorkflowRun): Stage | null {
  return STAGE_BY_WORKFLOW_FILE[getWorkflowFile(run)] ?? null;
}

// 예: 「claude-work code issue #5」, 「claude-test PR #10」
const RUN_TARGET: RegExp = /(issue|pr) #(\d+)\s*$/i;

export interface RunTarget {
  number: number;
  isPullRequest: boolean;
}

export function findRunTarget(run: WorkflowRun): RunTarget | null {
  const match: RegExpExecArray | null = RUN_TARGET.exec(run.display_title);
  if (match === null) {
    return null;
  }
  const [, kind, number] = match;
  return { number: Number(number), isPullRequest: kind.toLowerCase() === "pr" };
}

export function isRunOfIssue(run: WorkflowRun, issueNumber: number, prNumbers: readonly number[]): boolean {
  const target: RunTarget | null = findRunTarget(run);
  if (target === null || findRunRole(run) === null) {
    return false;
  }
  if (target.isPullRequest) {
    return prNumbers.includes(target.number);
  }
  return target.number === issueNumber;
}

export function getPullRequestNumbers(pullRequest: PullRequest | null): number[] {
  return pullRequest === null ? [] : [pullRequest.number];
}

export function getIssueTestRuns(runs: readonly WorkflowRun[], issueNumber: number, prNumbers: readonly number[]): WorkflowRun[] {
  return runs.filter((run: WorkflowRun): boolean => findRunRole(run) === Stage.TEST && isRunOfIssue(run, issueNumber, prNumbers));
}

export function findUnfinishedRun(runs: readonly WorkflowRun[], issueNumber: number, prNumbers: readonly number[]): WorkflowRun | null {
  const unfinishedRuns: WorkflowRun[] = runs.filter((run: WorkflowRun): boolean => run.status !== "completed" && isRunOfIssue(run, issueNumber, prNumbers));
  const activeRun: WorkflowRun | undefined = unfinishedRuns.find((run: WorkflowRun): boolean => run.status === "in_progress");
  return activeRun ?? unfinishedRuns[0] ?? null;
}
