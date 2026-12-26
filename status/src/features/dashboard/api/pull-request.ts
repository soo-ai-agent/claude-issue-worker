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

// 커밋 상태(statuses API 로 보고하는 외부 CI)를 검사와 같은 꼴로 바꾼다
export function checkOfStatus(status: CommitStatus): CheckRun {
  const isPending: boolean = status.state === "pending";
  return {
    id: status.id,
    name: status.context,
    status: isPending ? "in_progress" : "completed",
    conclusion: isPending ? null : status.state === "success" ? "success" : "failure",
    html_url: status.target_url ?? "",
  };
}

/** 머리 커밋의 검사(check-runs)와 커밋 상태(statuses)를 함께 읽습니다. 엔진도 둘을 함께 봅니다. */
async function fetchChecks(sha: string): Promise<readonly CheckRun[]> {
  const listRequest: Promise<CheckRunList> = api.get<CheckRunList>(`/commits/${encodeURIComponent(sha)}/check-runs?per_page=100`);
  const combined: CombinedStatus = await api.get<CombinedStatus>(`/commits/${encodeURIComponent(sha)}/status?per_page=100`);
  return [...(await listRequest).check_runs, ...combined.statuses.map(checkOfStatus)];
}

/** 머리 커밋의 검사 조회의 옵션입니다. 검사 표와 병합 버튼이 이 옵션 하나를 써서 요청은 한 번만 가요. */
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
