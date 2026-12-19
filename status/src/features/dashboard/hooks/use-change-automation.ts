import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { automationQueryKeys, disableAutomation, enableAutomation } from "@/api/automation";
import { setupQueryKeys } from "@/api/setup";

export interface ChangeAutomation {
  enable: UseMutationResult<void, Error, void>;
  disable: UseMutationResult<void, Error, void>;
}

/** 자동화를 켜고 끕니다. 끝나면 자동화 상태와 설치 점검(착수 워크플로가 켜졌는지)을 다시 읽습니다. */
export function useChangeAutomation(): ChangeAutomation {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  async function reloadWorkflow(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: automationQueryKeys.dispatchWorkflow });
    await queryClient.invalidateQueries({ queryKey: setupQueryKeys.install });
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
