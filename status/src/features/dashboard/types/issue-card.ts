import type { StageState } from "@/features/dashboard/types/stage-state";
import type { Issue } from "@/types/github/issue";
import type { PullRequest } from "@/types/github/pull-request";

export interface IssueCard {
  issue: Issue;
  pullRequest: PullRequest | null;
  state: StageState;
}
