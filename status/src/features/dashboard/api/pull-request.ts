import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { api } from "@/lib/api-client";
import type { Merge } from "@/features/dashboard/types";
import type { CheckRun } from "@/types/github";

interface CheckRunList {
  check_runs: CheckRun[];
}

interface CommitStatus {
  id: number;
  context: string;
  state: string;
  target_url: string | null;
}

export function checksOptions(sha: string) {
  return queryOptions({
    queryKey: ["checks", sha],
    queryFn: () => fetchChecks(sha),
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

// GitHub 은 검사 결과를 새 방식(check-runs)과 옛 방식(status) 두 곳에 나눠 두므로 둘을 합친다
async function fetchChecks(sha: string): Promise<CheckRun[]> {
  const commitPath = `/commits/${encodeURIComponent(sha)}`;
  const listRequest = api.get<CheckRunList>(`${commitPath}/check-runs?per_page=100`);
  const combined = await api.get<{ statuses: CommitStatus[] }>(`${commitPath}/status?per_page=100`);
  const list = await listRequest;
  return [...list.check_runs, ...combined.statuses.map(makeCheckFromStatus)];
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

function findConclusion(state: string): string | null {
  if (state === "pending") {
    return null;
  }
  return state === "success" ? "success" : "failure";
}

export function mergePullRequest(merge: Merge) {
  return api.put(`/pulls/${merge.number}/merge`, { sha: merge.sha, merge_method: merge.method });
}
