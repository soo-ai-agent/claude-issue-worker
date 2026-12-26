import type { StageState } from "@/features/dashboard/types/stage-state";
import type { Issue } from "@/types/github/issue";
import type { PullRequest } from "@/types/github/pull-request";

export interface IssueCard {
  readonly issue: Issue;
  // 일꾼이 PR 을 만들기 전에는 PR 이 없다
  readonly pullRequest: PullRequest | null;
  readonly state: StageState;
}
