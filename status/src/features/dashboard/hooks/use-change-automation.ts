import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { automationQueryKeys, disableAutomation, enableAutomation } from "@/api/automation";

export interface ChangeAutomation {
  enable: UseMutationResult<void, Error, void>;
  disable: UseMutationResult<void, Error, void>;
}

/** 자동화를 켜고 끕니다. 끝나면 자동화 상태를 다시 읽습니다. */
export function useChangeAutomation(): ChangeAutomation {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  function reloadWorkflow(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: automationQueryKeys.dispatchWorkflow });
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
