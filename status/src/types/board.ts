import type { Issue } from "@/types/github/issue";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface Board {
  issues: Issue[];
  pullRequests: PullRequest[];
  runs: WorkflowRun[];
  repliedIssueNumbers: number[];
}
