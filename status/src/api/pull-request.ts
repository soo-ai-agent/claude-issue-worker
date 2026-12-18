import { api } from "@/api/common/client";
import type { CheckRun, CheckRunList } from "@/types/github";

export const pullRequestQueryKeys = {
  checks: (sha: string) => ["checks", sha] as const,
};

export async function fetchChecks(sha: string): Promise<readonly CheckRun[]> {
  const list: CheckRunList = await api.get<CheckRunList>(`/commits/${encodeURIComponent(sha)}/check-runs?per_page=100`);
  return list.check_runs;
}

export interface Merge {
  readonly number: number;
  // 화면에 보이던 커밋만 머지한다. 그사이 커밋이 들어오면 GitHub 이 409 로 거절한다
  readonly sha: string;
  readonly method: string;
}

export function mergePullRequest(merge: Merge): Promise<void> {
  return api.put(`/pulls/${merge.number}/merge`, { sha: merge.sha, merge_method: merge.method });
}
