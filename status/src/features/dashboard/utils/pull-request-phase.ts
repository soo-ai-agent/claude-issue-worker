import { PullRequestPhase } from "@/features/dashboard/types/pull-request-phase";
import type { PullRequest } from "@/types/github/pull-request";

export function getPullRequestPhase(pullRequest: PullRequest): PullRequestPhase {
  if (pullRequest.merged_at !== null) {
    return PullRequestPhase.MERGED;
  }
  if (pullRequest.state === "closed") {
    return PullRequestPhase.CLOSED;
  }
  return PullRequestPhase.OPEN;
}
