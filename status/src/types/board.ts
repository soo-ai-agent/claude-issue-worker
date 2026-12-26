import type { Issue } from "@/types/github/issue";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface Board {
  readonly issues: readonly Issue[];
  readonly pullRequests: readonly PullRequest[];
  readonly runs: readonly WorkflowRun[];
  readonly repliedIssueNumbers: readonly number[];
}
