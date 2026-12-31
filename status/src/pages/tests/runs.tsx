import type { Board } from "@/types/board";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import { useMutation, useQueryClient, type QueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import tableStyles from "@/components/ui/data-table.module.css";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath, TESTS_PATH } from "@/config/paths";
import { RunBadge } from "@/features/logs/components/run-badge";
import { makeIssueFinder } from "@/features/logs/utils/base-issue";
import { NoTester } from "@/features/tests/components/no-tester";
import styles from "@/features/tests/components/tests.module.css";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
import { getRunName, makeDurationText, makeVerdictNote, VERDICT_TEXT, VERDICT_TONE } from "@/features/tests/utils/tests";
import { boardOptions } from "@/lib/github/board";
import { logRunsOptions } from "@/lib/github/logs";
import { cancelRun, rerunRun } from "@/lib/github/run";
import { testRunsOptions } from "@/lib/github/tests";
import { getRunStatus, type RunStatus } from "@/utils/run-status";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import baseStyles from "@/components/ui/base.module.css";
import { useGetBoard } from "@/hooks/use-get-board";

export function TestRunsRoute(): JSX.Element {
  const tests = useTestRows();
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const queryClient: QueryClient = useQueryClient();
  const [rerunId, setRerunId] = useState<number>();
  const [cancelId, setCancelId] = useState<number>();

  const rerun: UseMutationResult<void, Error, TestRow> = useMutation({
    mutationFn: (row: TestRow): Promise<void> => rerunRun(row.run.id),
    onSettled: reloadRuns,
  });
  const cancel: UseMutationResult<void, Error, TestRow> = useMutation({
    mutationFn: (row: TestRow): Promise<void> => cancelRun(row.run.id),
    onSettled: reloadRuns,
  });

  async function reloadRuns(): Promise<void> {
    await Promise.all([queryClient.invalidateQueries({ queryKey: boardOptions().queryKey }), queryClient.invalidateQueries({ queryKey: logRunsOptions().queryKey })]);
    void queryClient.invalidateQueries({ queryKey: testRunsOptions().queryKey });
  }

  if (tests.status === "pending") {
    return <QueryLoading />;
  }
  if (tests.status === "error") {
    return <QueryErrorNotice error={tests.error} />;
  }
  if (tests.status === "absent") {
    return <NoTester />;
  }
  const rerunRow: TestRow | undefined = tests.rows.find((row: TestRow): boolean => row.run.id === rerunId);
  const cancelRow: TestRow | undefined = tests.rows.find((row: TestRow): boolean => row.run.id === cancelId);
  const findIssueOfPull: IssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);

  return (
    <div className={styles.page}>
      <p className={styles.muted}>
        <strong>판정</strong>은 테스터의 결론, <strong>실행</strong>은 작업이 끝까지 돌았는지예요.
      </p>
      <RefetchFailure isRefetchError={tests.isRefetchError} />
      {rerun.isSuccess ? (
        <p role="status">
          <span className={baseStyles.data}>{getRunName(rerun.variables)}</span> 테스트를 다시 띄웠어요. 몇 초 뒤 표의 「실행」이 바뀌어요.
        </p>
      ) : (
        <></>
      )}
      {rerun.isError ? <QueryErrorNotice error={rerun.error} /> : <></>}
      {cancel.isError ? <QueryErrorNotice error={cancel.error} /> : <></>}
      <div className={tableStyles.scroll}>
        <table className={tableStyles.table} aria-label="테스트 실행 기록">
          <thead>
            <tr>
              <th scope="col">PR</th>
              <th scope="col">판정</th>
              <th scope="col">실행</th>
              <th scope="col">시작</th>
              <th scope="col">걸린 시간</th>
              <th scope="col">
                <span className={baseStyles.srOnly}>동작</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {tests.rows.map(
              (row: TestRow): JSX.Element => (
                <RunRow
                  key={row.run.id}
                  row={row}
                  issue={row.pr === null ? null : findIssueOfPull(row.pr)}
                  isChanging={rerun.isPending || cancel.isPending}
                  onRerun={setRerunId}
                  onCancel={setCancelId}
                />
              ),
            )}
          </tbody>
        </table>
        {tests.rows.length === 0 ? (
          <div className={tableStyles.empty}>
            <p>아직 테스트 실행이 없어요.</p>
            <p>
              <Link to={TESTS_PATH}>개요 탭에서 첫 테스트 돌리기</Link>
            </p>
          </div>
        ) : (
          <></>
        )}
      </div>
      {rerunRow !== undefined ? (
        <ConfirmDialog
          title={`${getRunName(rerunRow)} 테스트를 다시 돌릴까요?`}
          confirmLabel="다시 돌리기"
          isPending={rerun.isPending}
          onConfirm={(): void => rerun.mutate(rerunRow, { onSettled: (): void => setRerunId(undefined) })}
          onClose={(): void => setRerunId(undefined)}
        >
          <p>같은 PR 을 처음부터 다시 테스트해요. 통과하면 리뷰어를, 실패하면 일꾼을 띄워요. Claude 사용량이 들어요.</p>
        </ConfirmDialog>
      ) : (
        <></>
      )}
      {cancelRow !== undefined ? (
        <ConfirmDialog
          title={`${getRunName(cancelRow)} 실행을 취소할까요?`}
          confirmLabel="실행 취소"
          isPending={cancel.isPending}
          onConfirm={(): void => cancel.mutate(cancelRow, { onSettled: (): void => setCancelId(undefined) })}
          onClose={(): void => setCancelId(undefined)}
        >
          <p>테스터가 하던 일이 멈추고, PR 에 실패 알림이 남고, 사람이 다시 맡기기 전까지 그 PR 의 자동화가 멈춰요.</p>
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </div>
  );
}

interface RunRowProps {
  row: TestRow;
  issue: number | null;
  isChanging: boolean;
  onRerun: (runId: number) => void;
  onCancel: (runId: number) => void;
}

function RunRow({ row, issue, isChanging, onRerun, onCancel }: RunRowProps): JSX.Element {
  const { run, pr }: TestRow = row;
  const status: RunStatus = getRunStatus(run);
  return (
    <tr>
      <td>
        {pr === null ? <NoValue /> : <span className={tableStyles.title}>PR #{pr}</span>}{" "}
        {issue !== null ? (
          <Link className={tableStyles.rowLink} to={getIssuePath(issue, "test")}>
            이슈 #{issue}
          </Link>
        ) : (
          <></>
        )}
      </td>
      <td className={tableStyles.wrap}>{status.isFinished ? <Verdict row={row} /> : <NoValue />}</td>
      <td>
        <RunBadge run={run} />
      </td>
      <td className={tableStyles.meta}>
        <time dateTime={run.run_started_at} title={getFullTimeText(run.run_started_at)}>
          {getShortTimeText(run.run_started_at)}
        </time>
      </td>
      <td className={tableStyles.meta}>{makeDurationText(run, Date.now())}</td>
      <td>
        <div className={tableStyles.actions}>
          <a href={run.html_url} target="_blank" rel="noopener noreferrer">
            GitHub 에서 보기<span className={baseStyles.srOnly}> (새 탭)</span>
          </a>
          {status.isFinished ? (
            <Button disabled={isChanging} onClick={(): void => onRerun(run.id)}>
              다시 돌리기
            </Button>
          ) : (
            <Button data-variant="danger" disabled={isChanging} onClick={(): void => onCancel(run.id)}>
              취소
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}

function Verdict({ row }: { row: TestRow }): JSX.Element {
  const { pr, verdict }: TestRow = row;
  const hasReport: boolean = pr !== null && verdict !== TestVerdict.NONE;
  return (
    <>
      <div className={styles.verdict}>
        <StatusBadge tone={VERDICT_TONE[verdict]} label={VERDICT_TEXT[verdict]} />
        {hasReport ? (
          <Link className={tableStyles.rowLink} to={`${TESTS_PATH}/reports?pr=${pr}`}>
            보고 보기
          </Link>
        ) : (
          <></>
        )}
      </div>
      {verdict !== TestVerdict.PASSED ? <small className={styles.verdictHint}>{makeVerdictNote(row)}</small> : <></>}
    </>
  );
}
