import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { type TestRowsView, useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestRow } from "@/features/tests/types/test-row";
import { runNameOf } from "@/features/tests/utils/tests";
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
    // 다시 돌리기나 취소 요청이 가는 중이다
    readonly isChanging: boolean;
    // 방금 다시 띄운 실행의 이름. 성공을 알리는 데만 쓴다
    readonly rerunDoneName: string | null;
    readonly rerunError: Error | null;
    readonly cancelError: Error | null;
    // 다시 돌릴지, 취소할지 묻고 있는 실행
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

/** 실행 기록 탭의 실행 목록과, 실행을 다시 돌리고 취소하는 일입니다. */
export function useTestRuns(): TestRunsView {
  const tests: TestRowsView = useTestRows();
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  // 묻고 있는 실행은 번호로 기억하고, 실행은 그릴 때 목록에서 찾는다
  const [rerunningId, setRerunningId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  function requestRerun(row: TestRow): Promise<void> {
    return rerunRun(row.run.id);
  }

  function requestCancel(row: TestRow): Promise<void> {
    return cancelRun(row.run.id);
  }

  // 「지금」 줄은 보드의 실행을, 로그 목록은 로그 워크플로의 실행을 읽는다. 테스트 실행 목록도 함께 다시 읽는다
  async function reloadRuns(): Promise<void> {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: boardOptions().queryKey }),
      queryClient.invalidateQueries({ queryKey: logRunsOptions().queryKey }),
    ]);
    // 창은 이 목록을 다 받기 전에 닫는다. 그래서 기다리지 않는다
    void queryClient.invalidateQueries({ queryKey: testRunsOptions().queryKey });
  }

  // 성공 문장이 달라 변경마다 따로 둔다. mutate() 에 넘긴 실행이 variables 로 남아 성공을 알릴 때 쓴다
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

  // 이른 return 으로 좁힌 값을 써서 화살표 함수다. 끝나면(성공이든 실패든) 창을 닫는다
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
    rerunDoneName: rerun.isSuccess ? runNameOf(rerun.variables) : null,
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
