import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchWorkspaceRuns, workspaceQueryKeys } from "@/api/workspace";
import { RELOAD_INTERVAL_MS } from "@/config/dashboard";
import type { WorkflowRun } from "@/types/github";

export function useGetWorkspaceRuns(): UseQueryResult<readonly WorkflowRun[], Error> {
  return useQuery({ queryKey: workspaceQueryKeys.runs, queryFn: fetchWorkspaceRuns, refetchInterval: RELOAD_INTERVAL_MS });
}
