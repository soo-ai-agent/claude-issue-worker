import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { type TestRowsView, useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestRow } from "@/features/tests/types/test-row";
import { getRunName } from "@/features/tests/utils/tests";
import { boardOptions } from "@/lib/github/board";
import { logRunsOptions } from "@/lib/github/logs";
import { cancelRun, rerunRun } from "@/lib/github/run";
import { testRunsOptions } from "@/lib/github/tests";

export type TestRunsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "absent" }
  | {
    readonly status: "success";
    readonly rows: readonly TestRow[];
    readonly isRefetchError: boolean;
    readonly now: number;
    readonly isChanging: boolean;
    readonly rerunDoneName: string | null;
    readonly rerunError: Error | null;
    readonly cancelError: Error | null;
    readonly rerunning: TestRow | null;
    readonly cancelling: TestRow | null;
    readonly isRerunPending: boolean;
    readonly isCancelPending: boolean;
    readonly askRerun: (runId: number) => void;
    readonly askCancel: (runId: number) => void;
    readonly closeRerun: () => void;
    readonly closeCancel: () => void;
    readonly confirmRerun: () => void;
    readonly confirmCancel: () => void;
  };

export function useTestRuns(): TestRunsView {
  const tests: TestRowsView = useTestRows();
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  const [rerunningId, setRerunningId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  function requestRerun(row: TestRow): Promise<void> {
    return rerunRun(row.run.id);
  }

  function requestCancel(row: TestRow): Promise<void> {
    return cancelRun(row.run.id);
  }

  async function reloadRuns(): Promise<void> {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: boardOptions().queryKey }),
      queryClient.invalidateQueries({ queryKey: logRunsOptions().queryKey }),
    ]);
    void queryClient.invalidateQueries({ queryKey: testRunsOptions().queryKey });
  }

  const rerun: UseMutationResult<void, Error, TestRow> = useMutation({ mutationFn: requestRerun, onSettled: reloadRuns });
  const cancel: UseMutationResult<void, Error, TestRow> = useMutation({ mutationFn: requestCancel, onSettled: reloadRuns });

  function closeRerun(): void {
    setRerunningId(null);
  }

  function closeCancel(): void {
    setCancellingId(null);
  }

  if (tests.status !== "success") {
    return tests;
  }
  const rerunning: TestRow | null = tests.rows.find((row: TestRow): boolean => row.run.id === rerunningId) ?? null;
  const cancelling: TestRow | null = tests.rows.find((row: TestRow): boolean => row.run.id === cancellingId) ?? null;

  const confirmRerun: () => void = (): void => {
    if (rerunning !== null) {
      rerun.mutate(rerunning, { onSettled: closeRerun });
    }
  };
  const confirmCancel: () => void = (): void => {
    if (cancelling !== null) {
      cancel.mutate(cancelling, { onSettled: closeCancel });
    }
  };

  return {
    status: "success",
    rows: tests.rows,
    isRefetchError: tests.isRefetchError,
    now: Date.now(),
    isChanging: rerun.isPending || cancel.isPending,
    rerunDoneName: rerun.isSuccess ? getRunName(rerun.variables) : null,
    rerunError: rerun.error,
    cancelError: cancel.error,
    rerunning: rerunning,
    cancelling: cancelling,
    isRerunPending: rerun.isPending,
    isCancelPending: cancel.isPending,
    askRerun: setRerunningId,
    askCancel: setCancellingId,
    closeRerun: closeRerun,
    closeCancel: closeCancel,
    confirmRerun: confirmRerun,
    confirmCancel: confirmCancel,
  };
}
