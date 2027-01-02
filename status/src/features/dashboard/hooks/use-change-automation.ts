import { useMutation, useQueryClient, type QueryClient, type UseMutationResult } from "@tanstack/react-query";

import { disableAutomation, dispatchWorkflowOptions, enableAutomation } from "@/features/dashboard/api/automation";
import { installCheckOptions } from "@/lib/github/setup";

export interface AutomationMutations {
  enabling: UseMutationResult<void, Error, void>;
  disabling: UseMutationResult<void, Error, void>;
}

export function useChangeAutomation(): AutomationMutations {
  const queryClient: QueryClient = useQueryClient();

  async function reloadWorkflow(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: dispatchWorkflowOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: installCheckOptions().queryKey });
  }

  const enabling: UseMutationResult<void, Error, void> = useMutation({ mutationFn: enableAutomation, onSettled: reloadWorkflow });
  const disabling: UseMutationResult<void, Error, void> = useMutation({ mutationFn: disableAutomation, onSettled: reloadWorkflow });
  return { enabling, disabling };
}
