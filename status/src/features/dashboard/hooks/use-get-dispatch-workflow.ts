import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { dispatchWorkflowOptions } from "@/features/dashboard/api/automation";
import type { Workflow } from "@/types/github/workflow";

export function useGetDispatchWorkflow(): UseQueryResult<Workflow, Error> {
  return useQuery(dispatchWorkflowOptions());
}
