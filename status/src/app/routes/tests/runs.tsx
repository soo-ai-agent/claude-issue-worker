import { useQueryClient } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { testQueryKeys } from "@/api/tests";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { TESTS_PATH } from "@/config/dashboard";
import { type ChangeRun, useChangeRun } from "@/features/dashboard/hooks/use-change-run";
import { statusOfRun } from "@/features/dashboard/utils/status-tone";
import { NoTester } from "@/features/tests/components/no-tester";
import { type TestRows, useGetTestRows } from "@/features/tests/hooks/use-get-test-rows";
import { type TestRow, TestVerdict } from "@/features/tests/types/tests";
import { durationText, VERDICT_TEXT, VERDICT_TONE } from "@/features/tests/utils/tests";
import type { WorkflowRun } from "@/types/github";
import { clockText, dayText } from "@/utils/time";
import table from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/tests/tests.module.css";

export function TestRunsRoute(): JSX.Element {
  const tests: TestRows = useGetTestRows();
  const changeRun: ChangeRun = useChangeRun();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState<WorkflowRun | null>(null);
  if (tests.isPending) {
    return <QueryLoading />;
  }
  if (tests.loadError !== null) {
    return <QueryErrorNotice error={tests.loadError} />;
  }
  if (tests.rows === null) {
    return <NoTester />;
  }
  const now: number = Date.now();
  const isChanging: boolean = changeRun.rerun.isPending || changeRun.cancel.isPending;
  // 실행 목록은 테스트 화면의 키로도 읽으므로 함께 다시 읽는다
  const reload = (): Promise<void> => queryClient.invalidateQueries({ queryKey: testQueryKeys.runs });

  return (
    <div className={styles.page}>
      <p className={styles.muted}>
        <strong>판정</strong>은 테스터가 내린 결론이고, <strong>실행</strong>은 GitHub Actions 작업이 끝까지 돌았는지예요. 최신 실행이 맨 위에 와요.
      </p>
      <RefetchFailure isRefetchError={tests.isRefetchError} />
      {changeRun.rerun.isError ? <QueryErrorNotice error={changeRun.rerun.error} /> : null}
      {changeRun.cancel.isError ? <QueryErrorNotice error={changeRun.cancel.error} /> : null}
      <div className={table.scroll}>
        <table className={table.table}>
          <thead>
            <tr>
              <th scope="col">PR</th>
              <th scope="col">판정</th>
              <th scope="col">실행</th>
              <th scope="col">시작</th>
              <th scope="col">걸린 시간</th>
              <th scope="col"><span className="sr-only">동작</span></th>
            </tr>
          </thead>
          <tbody>
            {tests.rows.map((row: TestRow) => {
              const status = statusOfRun(row.run);
              return (
                <tr key={row.run.id}>
                  <td className={table.primary}>{row.pr === null ? row.run.display_title : `PR #${row.pr}`}</td>
                  <td>
                    {status.isFinished
                      ? <StatusBadge tone={VERDICT_TONE[row.verdict]} label={VERDICT_TEXT[row.verdict]} />
                      : <span>-</span>}
                  </td>
                  <td><StatusBadge tone={status.tone} label={status.label} /></td>
                  <td className={table.meta}>{dayText(row.run.run_started_at)} {clockText(row.run.run_started_at)}</td>
                  <td className={table.meta}>{durationText(row.run, now)}</td>
                  <td>
                    <div className={table.actions}>
                      {row.pr !== null && row.verdict !== TestVerdict.NONE
                        ? <Link to={`${TESTS_PATH}/reports?pr=${row.pr}`}>보고</Link>
                        : null}
                      <a href={row.run.html_url} target="_blank" rel="noopener noreferrer">로그(새 탭)</a>
                      {status.isFinished
                        ? (
                          <button type="button" disabled={isChanging} onClick={(): void => changeRun.rerun.mutate(row.run.id, { onSettled: reload })}>
                            다시 돌리기
                          </button>
                        )
                        : <button type="button" data-variant="danger" disabled={isChanging} onClick={(): void => setCancelling(row.run)}>취소</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {tests.rows.length === 0 ? <p className={table.empty}>아직 테스트 실행이 없어요. 개요 탭의 「PR 테스트하기」에서 첫 테스트를 띄워 보세요.</p> : null}
      </div>
      {cancelling !== null
        ? (
          <ConfirmDialog
            title={`${cancelling.display_title} 실행을 취소할까요?`}
            confirmLabel="실행 취소"
            isPending={changeRun.cancel.isPending}
            onConfirm={(): void => changeRun.cancel.mutate(cancelling.id, {
              onSettled: (): void => {
                setCancelling(null);
                void reload();
              },
            })}
            onClose={(): void => setCancelling(null)}
          >
            <p>테스터가 하던 일이 멈추고, PR 에 실패 알림이 남으며 claude-halted 라벨이 붙어 그 PR 의 자동화가 멈춰요.</p>
          </ConfirmDialog>
        )
        : null}
    </div>
  );
}
