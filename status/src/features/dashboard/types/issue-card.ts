import type { StageState } from "@/features/dashboard/types/stage-state";
import type { Issue } from "@/types/github/issue";
import type { PullRequest } from "@/types/github/pull-request";

export interface IssueCard {
  readonly issue: Issue;
  readonly pullRequest: PullRequest | null;
  readonly state: StageState;
}
