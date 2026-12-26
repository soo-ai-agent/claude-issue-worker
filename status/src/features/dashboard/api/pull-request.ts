import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import type { CombinedStatus } from "@/features/dashboard/types/combined-status";
import type { CommitStatus } from "@/features/dashboard/types/commit-status";
import type { Merge } from "@/features/dashboard/types/merge";
import { api } from "@/lib/api-client";
import type { CheckRun } from "@/types/github/check-run";
import type { CheckRunList } from "@/types/github/check-run-list";

const pullRequestQueryKeys = {
  checks: (sha: string) => ["checks", sha] as const,
};

function findConclusion(state: string): string | null {
  if (state === "pending") {
    return null;
  }
  return state === "success" ? "success" : "failure";
}

export function makeCheckFromStatus(status: CommitStatus): CheckRun {
  return {
    id: status.id,
    name: status.context,
    status: status.state === "pending" ? "in_progress" : "completed",
    conclusion: findConclusion(status.state),
    html_url: status.target_url ?? "",
  };
}

async function fetchChecks(sha: string): Promise<readonly CheckRun[]> {
  const listRequest: Promise<CheckRunList> = api.get<CheckRunList>(`/commits/${encodeURIComponent(sha)}/check-runs?per_page=100`);
  const combined: CombinedStatus = await api.get<CombinedStatus>(`/commits/${encodeURIComponent(sha)}/status?per_page=100`);
  return [...(await listRequest).check_runs, ...combined.statuses.map(makeCheckFromStatus)];
}

export function checksOptions(sha: string) {
  return queryOptions({
    queryKey: pullRequestQueryKeys.checks(sha),
    queryFn: (): Promise<readonly CheckRun[]> => fetchChecks(sha),
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

export function mergePullRequest(merge: Merge): Promise<void> {
  return api.put(`/pulls/${merge.number}/merge`, { sha: merge.sha, merge_method: merge.method });
}
