import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchLogRuns, logsQueryKeys } from "@/api/logs";
import { RELOAD_INTERVAL_MS, STALE_MS } from "@/config/dashboard";
import type { WorkflowRun } from "@/types/github";

function mapById(runs: WorkflowRun[]): Map<number, WorkflowRun> {
  return new Map(runs.map((run: WorkflowRun) => [run.id, run]));
}

/**
 * 로그를 남기는 워크플로의 최근 실행이에요. 키는 실행 id 예요. 로그 목록과 같은 주기로 읽어요.
 * 도는 실행이 있으면 보드처럼 자주 읽어, 로그 목록에서 실행이 끝나는 것을 바로 봐요.
 */
export function useGetLogRuns(): UseQueryResult<Map<number, WorkflowRun>, Error> {
  return useQuery({
    queryKey: logsQueryKeys.runs,
    queryFn: fetchLogRuns,
    select: mapById,
    staleTime: STALE_MS.logs,
    refetchInterval: (query): number =>
      (query.state.data ?? []).some((run: WorkflowRun) => run.status !== "completed") ? RELOAD_INTERVAL_MS : STALE_MS.logs,
  });
}
