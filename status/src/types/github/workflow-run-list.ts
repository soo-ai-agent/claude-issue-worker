import type { WorkflowRun } from "@/types/github/workflow-run";

export interface WorkflowRunList {
  readonly workflow_runs: readonly WorkflowRun[];
}
