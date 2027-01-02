import { ApiError, getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import type { Commit, PullRequest } from "@/types/github";
import type { ChangedFile, CodeTree } from "@/types/shared";

interface Comparison {
  commits: Commit[];
}

export async function getBranchCommits(baseBranch: string, branch: string): Promise<Commit[]> {
  const comparePath: string = `/compare/${encodeURIComponent(baseBranch)}...${encodeURIComponent(branch)}`;
  const comparison: Comparison | null = await getOrNull(api.get<Comparison>(comparePath), [404]);
  return comparison === null ? [] : comparison.commits;
}

interface BranchResponse {
  name: string;
}

export async function hasBranch(branch: string): Promise<boolean> {
  const found: BranchResponse | null = await getOrNull(api.get<BranchResponse>(`/branches/${encodeURIComponent(branch)}`), [404]);
  return found !== null;
}

export function getTreeAt(ref: string): Promise<CodeTree> {
  return api.get<CodeTree>(`/git/trees/${encodeURIComponent(ref)}?recursive=1`);
}

interface FileComparison {
  files?: ChangedFile[];
}

// GitHub 의 compare 는 기준 브랜치가 없거나 공통 조상이 없어도 404 를 낸다
export async function getBranchChanges(branch: string): Promise<ChangedFile[]> {
  try {
    const comparison: FileComparison = await api.get<FileComparison>(`/compare/HEAD...${encodeURIComponent(branch)}`);
    return comparison.files ?? [];
  } catch (error) {
    const isMissing: boolean = error instanceof ApiError && error.status === 404;
    if (isMissing && !(await hasBranch(branch))) {
      return [];
    }
    throw error;
  }
}

export interface PullRequestResponse extends Omit<PullRequest, "merged_at" | "hasConflict" | "head"> {
  merged_at: string | null;
  // 목록에는 없고, PR 하나를 읽어도 GitHub 이 계산하기 전에는 null 이다
  mergeable?: boolean | null;
  // 포크 저장소를 지우면 repo 가 null 로 온다
  head: Omit<PullRequest["head"], "repo"> & { repo: PullRequest["head"]["repo"] | null };
}

export function readPullRequest({ merged_at, mergeable, head, ...pullRequest }: PullRequestResponse): PullRequest {
  return {
    ...pullRequest,
    merged_at: merged_at ?? "",
    hasConflict: mergeable === false,
    head: { ...head, repo: { full_name: head.repo?.full_name ?? "" } },
  };
}

export function findPullRequest(pullRequests: readonly PullRequest[], branch: string): PullRequest | null {
  return pullRequests.find((pullRequest: PullRequest): boolean => pullRequest.head.ref === branch) ?? null;
}
