import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { WorkflowRun } from "@/types/github/workflow-run";
import { testRunsOptions } from "@/lib/github/tests";

export function useGetTestRuns(): UseQueryResult<WorkflowRun[] | null, Error> {
  return useQuery(testRunsOptions());
}
