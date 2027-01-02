import { EngineWorkflow } from "@/config/engine";
import { Stage } from "@/features/dashboard/types";
import type { PullRequest, WorkflowRun } from "@/types/github";

const STAGE_BY_WORKFLOW_FILE: Partial<Record<string, Stage>> = {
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

export interface RoleRun {
  role: Stage;
  run: WorkflowRun;
}

export function getRoleRuns(runs: readonly WorkflowRun[]): RoleRun[] {
  return runs.flatMap((run: WorkflowRun): RoleRun[] => {
    const role: Stage | null = findRunRole(run);
    return role === null ? [] : [{ role, run }];
  });
}

export interface RunTarget {
  number: number;
  isPullRequest: boolean;
}

export function findRunTarget(run: WorkflowRun): RunTarget | null {
  const match: RegExpExecArray | null = RUN_TARGET.exec(run.display_title);
  if (match === null) {
    return null;
  }
  const [, kind, number]: RegExpExecArray = match;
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

export function findUnfinishedRun(runs: readonly WorkflowRun[], issueNumber: number, prNumbers: readonly number[]): RoleRun | null {
  const unfinishedRuns: RoleRun[] = getRoleRuns(runs).filter(({ run }: RoleRun): boolean => run.status !== "completed" && isRunOfIssue(run, issueNumber, prNumbers));
  const activeRun: RoleRun | undefined = unfinishedRuns.find(({ run }: RoleRun): boolean => run.status === "in_progress");
  return activeRun ?? unfinishedRuns.at(0) ?? null;
}
