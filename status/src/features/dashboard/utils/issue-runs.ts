import { EngineWorkflow } from "@/config/engine";
import { Stage } from "@/features/dashboard/types";
import type { PullRequest, WorkflowRun } from "@/types/github";
import type { IssueDetail } from "@/types/shared";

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
const RUN_TARGET = /(issue|pr) #(\d+)\s*$/i;

interface RunTarget {
  number: number;
  isPullRequest: boolean;
}

export function findRunTarget(run: WorkflowRun): RunTarget | null {
  const match = RUN_TARGET.exec(run.display_title);
  if (match === null) {
    return null;
  }
  const [, kind, number] = match;
  return { number: Number(number), isPullRequest: kind.toLowerCase() === "pr" };
}

export function isRunOfIssue(run: WorkflowRun, issueNumber: number, prNumbers: number[]): boolean {
  const target = findRunTarget(run);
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

export function getIssueTestRuns(
  runs: WorkflowRun[],
  issueNumber: number,
  prNumbers: number[],
): WorkflowRun[] {
  return runs.filter(
    (run) => findRunRole(run) === Stage.TEST && isRunOfIssue(run, issueNumber, prNumbers),
  );
}

export function findUnfinishedRun(detail: IssueDetail): WorkflowRun | null {
  const prNumbers = getPullRequestNumbers(detail.pullRequest);
  const unfinishedRuns = detail.runs.filter(
    (run) => run.status !== "completed" && isRunOfIssue(run, detail.issue.number, prNumbers),
  );
  const activeRun = unfinishedRuns.find((run) => run.status === "in_progress");
  return activeRun ?? unfinishedRuns[0] ?? null;
}
