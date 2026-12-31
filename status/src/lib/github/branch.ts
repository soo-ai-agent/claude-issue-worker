import { ApiError, getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import type { Commit } from "@/types/github/commit";
import type { PullRequest } from "@/types/github/pull-request";
import type { ChangedFile } from "@/types/changed-file";
import type { CodeTree } from "@/types/code-tree";

interface Comparison {
  commits: Commit[];
}

export async function getBranchCommits(baseBranch: string, branch: string): Promise<Commit[]> {
  const comparePath: string = `/compare/${encodeURIComponent(baseBranch)}...${encodeURIComponent(branch)}`;
  const comparison: Comparison | null = await getOrNull(api.get<Comparison>(comparePath), [404]);
  return comparison === null ? [] : comparison.commits;
}

export async function hasBranch(branch: string): Promise<boolean> {
  const found: object | null = await getOrNull(api.get<object>(`/branches/${encodeURIComponent(branch)}`), [404]);
  return found !== null;
}

export function getTreeAt(ref: string): Promise<CodeTree> {
  return api.get<CodeTree>(`/git/trees/${encodeURIComponent(ref)}?recursive=1`);
}

// GitHub 의 compare 는 기준 브랜치가 없거나 공통 조상이 없어도 404 를 낸다
export async function getChanges(base: string, branch: string): Promise<ChangedFile[] | null> {
  try {
    const comparison = await api.get<{ files?: ChangedFile[] }>(`/compare/${encodeURIComponent(base)}...${encodeURIComponent(branch)}`);
    return comparison.files ?? [];
  } catch (error) {
    const isMissing: boolean = error instanceof ApiError && error.status === 404;
    if (isMissing && !(await hasBranch(branch))) {
      return null;
    }
    throw error;
  }
}

export function findPullRequest(pullRequests: readonly PullRequest[], branch: string): PullRequest | null {
  return pullRequests.find((pullRequest: PullRequest): boolean => pullRequest.head.ref === branch) ?? null;
}
