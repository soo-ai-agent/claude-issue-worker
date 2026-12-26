import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { logRunsOptions } from "@/lib/github/logs";
import { mapRunsById } from "@/features/logs/utils/rows";
import type { WorkflowRun } from "@/types/github/workflow-run";

/** 로그를 남기는 워크플로의 최근 실행이에요. 키는 실행 id 예요. */
export function useGetLogRuns(): UseQueryResult<Map<number, WorkflowRun>, Error> {
  return useQuery({ ...logRunsOptions(), select: mapRunsById });
}
