import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  disableAutomation,
  dispatchWorkflowOptions,
  enableAutomation,
} from "@/features/dashboard/api/automation";
import { installCheckOptions } from "@/lib/github/setup";

export function useChangeAutomation() {
  const queryClient = useQueryClient();

  async function reloadWorkflow() {
    await queryClient.invalidateQueries({ queryKey: dispatchWorkflowOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: installCheckOptions().queryKey });
  }

  const enable = useMutation({ mutationFn: enableAutomation, onSettled: reloadWorkflow });
  const disable = useMutation({ mutationFn: disableAutomation, onSettled: reloadWorkflow });
  return { enable, disable };
}
