import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { automationQueryKeys, fetchDispatchWorkflow } from "@/api/automation";
import { RELOAD_INTERVAL_MS } from "@/config/dashboard";
import type { Workflow } from "@/types/github";

export function useGetDispatchWorkflow(): UseQueryResult<Workflow, Error> {
  return useQuery({
    queryKey: automationQueryKeys.dispatchWorkflow,
    queryFn: fetchDispatchWorkflow,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}
