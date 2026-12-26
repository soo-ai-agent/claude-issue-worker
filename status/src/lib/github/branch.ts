import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import type { Commit } from "@/types/github/commit";
import type { Comparison } from "@/types/github/comparison";
import type { PullRequest } from "@/types/github/pull-request";

export async function fetchBranchCommits(baseBranch: string, branch: string): Promise<readonly Commit[]> {
  try {
    const comparison: Comparison = await api.get<Comparison>(`/compare/${encodeURIComponent(baseBranch)}...${encodeURIComponent(branch)}`);
    return comparison.commits;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
}

export function findPullRequest(pullRequests: readonly PullRequest[], branch: string): PullRequest | null {
  for (const pullRequest of pullRequests) {
    if (pullRequest.head.ref === branch) {
      return pullRequest;
    }
  }
  return null;
}
