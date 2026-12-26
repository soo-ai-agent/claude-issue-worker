import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { logRunsOptions } from "@/lib/github/logs";
import { makeRunMap } from "@/features/logs/utils/rows";
import type { WorkflowRun } from "@/types/github/workflow-run";

export function useGetLogRuns(): UseQueryResult<Map<number, WorkflowRun>, Error> {
  return useQuery({ ...logRunsOptions(), select: makeRunMap });
}
