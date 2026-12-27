import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { workspaceRunsOptions } from "@/lib/github/workspace";
import type { WorkflowRun } from "@/types/github";

export function useGetWorkspaceRuns(): UseQueryResult<WorkflowRun[], Error> {
  return useQuery(workspaceRunsOptions());
}
