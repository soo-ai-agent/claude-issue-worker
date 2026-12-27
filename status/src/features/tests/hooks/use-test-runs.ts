import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestRow } from "@/features/tests/types/test-row";
import { getRunName } from "@/features/tests/utils/tests";
import { boardOptions } from "@/lib/github/board";
import { logRunsOptions } from "@/lib/github/logs";
import { cancelRun, rerunRun } from "@/lib/github/run";
import { testRunsOptions } from "@/lib/github/tests";

export type TestRunsView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "absent" }
  | {
      status: "success";
      rows: TestRow[];
      isRefetchError: boolean;
      now: number;
      isChanging: boolean;
      rerunDoneName: string | null;
      rerunError: Error | null;
      cancelError: Error | null;
      rerunning: TestRow | null;
      cancelling: TestRow | null;
      isRerunPending: boolean;
      isCancelPending: boolean;
      askRerun: (runId: number) => void;
      askCancel: (runId: number) => void;
      closeRerun: () => void;
      closeCancel: () => void;
      confirmRerun: () => void;
      confirmCancel: () => void;
    };

function findRow(rows: TestRow[], runId: number | null): TestRow | null {
  return rows.find((row) => row.run.id === runId) ?? null;
}

export function useTestRuns(): TestRunsView {
  const tests = useTestRows();
  const queryClient = useQueryClient();
  const [rerunningId, setRerunningId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  async function reloadRuns() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: boardOptions().queryKey }),
      queryClient.invalidateQueries({ queryKey: logRunsOptions().queryKey }),
    ]);
    void queryClient.invalidateQueries({ queryKey: testRunsOptions().queryKey });
  }

  const rerun = useMutation({
    mutationFn: (row: TestRow) => rerunRun(row.run.id),
    onSettled: reloadRuns,
  });
  const cancel = useMutation({
    mutationFn: (row: TestRow) => cancelRun(row.run.id),
    onSettled: reloadRuns,
  });

  function closeRerun() {
    setRerunningId(null);
  }

  function closeCancel() {
    setCancellingId(null);
  }

  if (tests.status !== "success") {
    return tests;
  }
  const rerunning = findRow(tests.rows, rerunningId);
  const cancelling = findRow(tests.rows, cancellingId);

  const confirmRerun: () => void = () => {
    if (rerunning !== null) {
      rerun.mutate(rerunning, { onSettled: closeRerun });
    }
  };
  const confirmCancel: () => void = () => {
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
    rerunning,
    cancelling,
    isRerunPending: rerun.isPending,
    isCancelPending: cancel.isPending,
    askRerun: setRerunningId,
    askCancel: setCancellingId,
    closeRerun,
    closeCancel,
    confirmRerun,
    confirmCancel,
  };
}
