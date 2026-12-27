import { PullRequestPhase } from "@/features/dashboard/types";
import type { PullRequest } from "@/types/github";

export function getPullRequestPhase(pullRequest: PullRequest): PullRequestPhase {
  if (pullRequest.merged_at !== null) {
    return PullRequestPhase.MERGED;
  }
  if (pullRequest.state === "closed") {
    return PullRequestPhase.CLOSED;
  }
  return PullRequestPhase.OPEN;
}
