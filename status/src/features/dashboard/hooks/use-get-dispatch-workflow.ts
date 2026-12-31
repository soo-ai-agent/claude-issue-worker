import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { Workflow } from "@/types/github/workflow";
import { dispatchWorkflowOptions } from "@/features/dashboard/api/automation";

export function useGetDispatchWorkflow(): UseQueryResult<Workflow, Error> {
  return useQuery(dispatchWorkflowOptions());
}
