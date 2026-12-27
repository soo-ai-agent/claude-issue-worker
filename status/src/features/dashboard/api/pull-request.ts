import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { api } from "@/lib/api-client";
import type { CommitStatus, Merge } from "@/features/dashboard/types";
import type { CheckRun, CheckRunList } from "@/types/github";

export interface CombinedStatus {
  statuses: CommitStatus[];
}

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

async function fetchChecks(sha: string): Promise<CheckRun[]> {
  const listRequest = api.get<CheckRunList>(
    `/commits/${encodeURIComponent(sha)}/check-runs?per_page=100`,
  );
  const combined = await api.get<CombinedStatus>(
    `/commits/${encodeURIComponent(sha)}/status?per_page=100`,
  );
  return [...(await listRequest).check_runs, ...combined.statuses.map(makeCheckFromStatus)];
}

export function checksOptions(sha: string) {
  return queryOptions({
    queryKey: pullRequestQueryKeys.checks(sha),
    queryFn: () => fetchChecks(sha),
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

export function mergePullRequest(merge: Merge) {
  return api.put(`/pulls/${merge.number}/merge`, { sha: merge.sha, merge_method: merge.method });
}
