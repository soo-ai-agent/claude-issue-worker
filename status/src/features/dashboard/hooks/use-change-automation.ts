import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { disableAutomation, dispatchWorkflowOptions, enableAutomation } from "@/features/dashboard/api/automation";
import { installCheckOptions } from "@/lib/github/setup";

export interface ChangeAutomation {
  readonly enable: UseMutationResult<void, Error, void>;
  readonly disable: UseMutationResult<void, Error, void>;
}

export function useChangeAutomation(): ChangeAutomation {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  async function reloadWorkflow(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: dispatchWorkflowOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: installCheckOptions().queryKey });
  }

  const enable: UseMutationResult<void, Error, void> = useMutation({
    mutationFn: enableAutomation,
    onSettled: reloadWorkflow,
  });
  const disable: UseMutationResult<void, Error, void> = useMutation({
    mutationFn: disableAutomation,
    onSettled: reloadWorkflow,
  });
  return { enable: enable, disable: disable };
}
