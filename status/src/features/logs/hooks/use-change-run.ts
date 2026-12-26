import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import type { RunChange } from "@/features/logs/types/run-change";
import { boardOptions } from "@/lib/github/board";
import { logRunsOptions } from "@/lib/github/logs";
import { cancelRun, rerunRun } from "@/lib/github/run";

export interface ChangeRun {
  readonly isRerunning: boolean;
  readonly isCancelling: boolean;
  // 마지막 다시 돌리기, 취소가 실패했으면 그 오류. 아니면 null
  readonly rerunError: Error | null;
  readonly cancelError: Error | null;
  // 고른 실행을 다시 돌리거나 취소해요. onSettled 는 성공하든 실패하든 요청이 끝나면 불려요
  readonly change: (change: RunChange, onSettled: () => void) => void;
}

/** 실행을 다시 돌리고 취소합니다. 끝나면 실행 목록을 다시 읽습니다. */
export function useChangeRun(): ChangeRun {
  const queryClient: QueryClient = useQueryClient();

  // 「지금」 줄은 보드의 실행을, 로그 목록은 로그 워크플로의 실행을 읽는다
  async function reloadRuns(): Promise<void> {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: boardOptions().queryKey }),
      queryClient.invalidateQueries({ queryKey: logRunsOptions().queryKey }),
    ]);
  }

  const rerun: UseMutationResult<void, Error, number> = useMutation({ mutationFn: rerunRun, onSettled: reloadRuns });
  const cancel: UseMutationResult<void, Error, number> = useMutation({ mutationFn: cancelRun, onSettled: reloadRuns });

  function change(runChange: RunChange, onSettled: () => void): void {
    if (runChange.kind === "cancel") {
      cancel.mutate(runChange.run.id, { onSettled: onSettled });
      return;
    }
    rerun.mutate(runChange.run.id, { onSettled: onSettled });
  }

  return {
    isRerunning: rerun.isPending,
    isCancelling: cancel.isPending,
    rerunError: rerun.isError ? rerun.error : null,
    cancelError: cancel.isError ? cancel.error : null,
    change: change,
  };
}
