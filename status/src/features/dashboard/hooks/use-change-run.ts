import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { boardQueryKeys } from "@/api/board";
import { logsQueryKeys } from "@/api/logs";
import { cancelRun, rerunRun } from "@/api/run";

export interface ChangeRun {
  rerun: UseMutationResult<void, Error, number>;
  cancel: UseMutationResult<void, Error, number>;
}

/** 실행을 다시 돌리고 취소합니다. 끝나면 실행 목록을 다시 읽습니다. */
export function useChangeRun(): ChangeRun {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  // 「지금」 줄은 보드의 실행을, 로그 목록은 로그 워크플로의 실행을 읽는다
  async function reloadRuns(): Promise<void> {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: boardQueryKeys.board }),
      queryClient.invalidateQueries({ queryKey: logsQueryKeys.runs }),
    ]);
  }

  const rerun: UseMutationResult<void, Error, number> = useMutation({ mutationFn: rerunRun, onSettled: reloadRuns });
  const cancel: UseMutationResult<void, Error, number> = useMutation({ mutationFn: cancelRun, onSettled: reloadRuns });
  return { rerun: rerun, cancel: cancel };
}
