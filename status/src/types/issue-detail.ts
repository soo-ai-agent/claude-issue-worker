import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { Issue } from "@/types/github/issue";
import type { IssueEvent } from "@/types/github/issue-event";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface IssueDetail {
  readonly issue: Issue;
  readonly comments: readonly Comment[];
  readonly issueEvents: readonly IssueEvent[];
  readonly pullRequest: PullRequest | null;
  readonly pullRequestComments: readonly Comment[];
  readonly pullRequestEvents: readonly IssueEvent[];
  readonly commits: readonly Commit[];
  readonly runs: readonly WorkflowRun[];
}
