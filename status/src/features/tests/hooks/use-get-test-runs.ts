import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testRunsOptions } from "@/lib/github/tests";
import type { WorkflowRun } from "@/types/github/workflow-run";

export function useGetTestRuns(): UseQueryResult<readonly WorkflowRun[] | null, Error> {
  return useQuery(testRunsOptions());
}
