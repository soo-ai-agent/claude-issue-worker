import { getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import type { Commit } from "@/types/github/commit";
import type { Comparison } from "@/types/github/comparison";
import type { PullRequest } from "@/types/github/pull-request";

export async function fetchBranchCommits(baseBranch: string, branch: string): Promise<readonly Commit[]> {
  const comparePath: string = `/compare/${encodeURIComponent(baseBranch)}...${encodeURIComponent(branch)}`;
  const comparison: Comparison | null = await getOrNull(api.get<Comparison>(comparePath), [404]);
  return comparison === null ? [] : comparison.commits;
}

export function findPullRequest(pullRequests: readonly PullRequest[], branch: string): PullRequest | null {
  return pullRequests.find((pullRequest: PullRequest): boolean => pullRequest.head.ref === branch) ?? null;
}
