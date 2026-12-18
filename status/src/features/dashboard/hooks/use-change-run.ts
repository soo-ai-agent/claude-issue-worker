import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { boardQueryKeys } from "@/api/board";
import { cancelRun, rerunRun } from "@/api/run";

export interface ChangeRun {
  rerun: UseMutationResult<void, Error, number>;
  cancel: UseMutationResult<void, Error, number>;
}

/** 실행을 다시 돌리고 취소합니다. 끝나면 실행 목록을 다시 읽습니다. */
export function useChangeRun(): ChangeRun {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  function reloadRuns(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: boardQueryKeys.board });
  }

  const rerun: UseMutationResult<void, Error, number> = useMutation({ mutationFn: rerunRun, onSettled: reloadRuns });
  const cancel: UseMutationResult<void, Error, number> = useMutation({ mutationFn: cancelRun, onSettled: reloadRuns });
  return { rerun: rerun, cancel: cancel };
}
