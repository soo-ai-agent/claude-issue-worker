import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchLogRuns, logsQueryKeys } from "@/api/logs";
import type { WorkflowRun } from "@/types/github";

// 로그 목록과 같은 주기로 읽어요
const LOG_RUNS_STALE_MS: number = 60 * 1000;

function mapById(runs: WorkflowRun[]): Map<number, WorkflowRun> {
  return new Map(runs.map((run: WorkflowRun) => [run.id, run]));
}

/** 로그를 남기는 워크플로의 최근 실행이에요. 키는 실행 id 예요. */
export function useGetLogRuns(): UseQueryResult<Map<number, WorkflowRun>, Error> {
  return useQuery({ queryKey: logsQueryKeys.runs, queryFn: fetchLogRuns, select: mapById, staleTime: LOG_RUNS_STALE_MS });
}
