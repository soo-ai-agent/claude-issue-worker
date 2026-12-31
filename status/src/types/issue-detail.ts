import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { Issue } from "@/types/github/issue";
import type { IssueEvent } from "@/types/github/issue-event";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface IssueDetail {
  issue: Issue;
  comments: Comment[];
  issueEvents: IssueEvent[];
  pullRequest: PullRequest | null;
  pullRequestComments: Comment[];
  pullRequestEvents: IssueEvent[];
  commits: Commit[];
  runs: WorkflowRun[];
}
