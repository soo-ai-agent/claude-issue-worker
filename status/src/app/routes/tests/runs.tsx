import { useQueryClient } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { testQueryKeys } from "@/api/tests";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { TESTS_PATH } from "@/config/dashboard";
import { type ChangeRun, useChangeRun } from "@/features/dashboard/hooks/use-change-run";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import { NoTester } from "@/features/tests/components/no-tester";
import { type TestRows, useGetTestRows } from "@/features/tests/hooks/use-get-test-rows";
import { type TestRow, TestVerdict } from "@/features/tests/types/tests";
import { durationText, VERDICT_HINT, VERDICT_TEXT, VERDICT_TONE } from "@/features/tests/utils/tests";
import type { WorkflowRun } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import table from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/tests/tests.module.css";

export function TestRunsRoute(): JSX.Element {
  const tests: TestRows = useGetTestRows();
  const changeRun: ChangeRun = useChangeRun();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState<WorkflowRun | null>(null);
  const [rerunning, setRerunning] = useState<TestRow | null>(null);
  // 다시 띄운 실행의 이름. 성공을 알리는 데만 쓴다
  const [rerunDone, setRerunDone] = useState<string | null>(null);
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
  const nameOf = (row: TestRow): string => (row.pr === null ? row.run.display_title : `PR #${row.pr}`);

  return (
    <div className={styles.page}>
      <p className={styles.muted}>
        <strong>판정</strong>은 테스터의 결론, <strong>실행</strong>은 작업이 끝까지 돌았는지예요.
      </p>
      <RefetchFailure isRefetchError={tests.isRefetchError} />
      {rerunDone !== null && changeRun.rerun.isSuccess ? <p role="status"><span className="data">{rerunDone}</span> 테스트를 다시 띄웠어요. 몇 초 뒤 표 맨 위에 나와요.</p> : null}
      {changeRun.rerun.isError ? <QueryErrorNotice error={changeRun.rerun.error} /> : null}
      {changeRun.cancel.isError ? <QueryErrorNotice error={changeRun.cancel.error} /> : null}
      <div className={table.scroll}>
        <table className={table.table} aria-label="테스트 실행 기록">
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
              const status: RunStatus = statusOfRun(row.run);
              return (
                <tr key={row.run.id}>
                  <td>{row.pr === null ? <NoValue /> : <span className={table.title}>PR #{row.pr}</span>}</td>
                  <td>
                    {status.isFinished
                      ? (
                        <>
                          <div className={styles.verdict}>
                            <StatusBadge tone={VERDICT_TONE[row.verdict]} label={VERDICT_TEXT[row.verdict]} />
                            {row.pr !== null && row.verdict !== TestVerdict.NONE
                              ? <Link className={table.rowLink} to={`${TESTS_PATH}/reports?pr=${row.pr}`}>보고 보기</Link>
                              : null}
                          </div>
                          {row.verdict === TestVerdict.PASSED ? null : <small className={styles.verdictHint}>{VERDICT_HINT[row.verdict]}</small>}
                        </>
                      )
                      : <NoValue />}
                  </td>
                  <td><StatusBadge tone={status.tone} label={status.label} /></td>
                  <td className={table.meta}>
                    <time dateTime={row.run.run_started_at} title={fullTimeText(row.run.run_started_at)}>{shortTimeText(row.run.run_started_at)}</time>
                  </td>
                  <td className={table.meta}>{durationText(row.run, now)}</td>
                  <td>
                    <div className={table.actions}>
                      <a href={row.run.html_url} target="_blank" rel="noopener noreferrer">GitHub 에서 보기<span className="sr-only"> (새 탭)</span></a>
                      {status.isFinished
                        ? (
                          <button type="button" disabled={isChanging} onClick={(): void => setRerunning(row)}>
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
        {tests.rows.length === 0
          ? (
            <div className={table.empty}>
              <p>아직 테스트 실행이 없어요.</p>
              <p><Link to={TESTS_PATH}>개요 탭에서 첫 테스트 돌리기</Link></p>
            </div>
          )
          : null}
      </div>
      {rerunning !== null
        ? (
          <ConfirmDialog
            title={`${nameOf(rerunning)} 테스트를 다시 돌릴까요?`}
            confirmLabel="다시 돌리기"
            isPending={changeRun.rerun.isPending}
            onConfirm={(): void => changeRun.rerun.mutate(rerunning.run.id, {
              onSuccess: (): void => setRerunDone(nameOf(rerunning)),
              onSettled: (): void => {
                setRerunning(null);
                void reload();
              },
            })}
            onClose={(): void => setRerunning(null)}
          >
            <p>같은 PR 을 처음부터 다시 테스트해요. 통과하면 리뷰어를, 실패하면 일꾼을 띄워요. Claude 사용량이 들어요.</p>
          </ConfirmDialog>
        )
        : null}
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
            <p>테스터가 하던 일이 멈추고, PR 에 실패 알림이 남고, 사람이 다시 맡기기 전까지 그 PR 의 자동화가 멈춰요.</p>
          </ConfirmDialog>
        )
        : null}
    </div>
  );
}
