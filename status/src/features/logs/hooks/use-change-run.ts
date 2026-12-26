import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import type { RunChange } from "@/features/logs/types/run-change";
import { boardOptions } from "@/lib/github/board";
import { logRunsOptions } from "@/lib/github/logs";
import { cancelRun, rerunRun } from "@/lib/github/run";

export interface ChangeRun {
  readonly isRerunning: boolean;
  readonly isCancelling: boolean;
  readonly rerunError: Error | null;
  readonly cancelError: Error | null;
  readonly change: (change: RunChange, onSettled: () => void) => void;
}

export function useChangeRun(): ChangeRun {
  const queryClient: QueryClient = useQueryClient();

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
