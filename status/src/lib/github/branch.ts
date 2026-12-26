import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import type { Commit } from "@/types/github/commit";
import type { Comparison } from "@/types/github/comparison";
import type { PullRequest } from "@/types/github/pull-request";

/**
 * 브랜치가 기준 브랜치보다 앞선 커밋을 읽습니다.
 *
 * @param baseBranch - 기준 브랜치.
 * @param branch - 작업 브랜치.
 * @returns 오래된 것부터 늘어놓은 커밋. 브랜치가 아직 없으면 빈 목록.
 */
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

/**
 * 브랜치로 PR 을 찾습니다.
 *
 * @param pullRequests - PR 목록.
 * @param branch - 작업 브랜치.
 * @returns 그 브랜치의 PR. 없으면 null.
 */
export function findPullRequest(pullRequests: readonly PullRequest[], branch: string): PullRequest | null {
  for (const pullRequest of pullRequests) {
    if (pullRequest.head.ref === branch) {
      return pullRequest;
    }
  }
  return null;
}
