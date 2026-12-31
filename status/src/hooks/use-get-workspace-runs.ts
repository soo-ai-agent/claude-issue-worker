import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { WorkflowRun } from "@/types/github/workflow-run";
import { workspaceRunsOptions } from "@/lib/github/workspace";

export function useGetWorkspaceRuns(): UseQueryResult<WorkflowRun[], Error> {
  return useQuery(workspaceRunsOptions());
}
