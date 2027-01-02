import { useMutation, useQuery, useQueryClient, type QueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ENGINE_REPOSITORY_URL } from "@/config/dashboard";
import type { RoleKey } from "@/config/engine";
import styles from "@/features/logs/components/logs.module.css";
import { useLogRows, type LogRowsView } from "@/features/logs/hooks/use-log-rows";
import { getTargetLabel, parseRunTarget } from "@/features/logs/utils/log-target";
import { getRoleName } from "@/features/logs/utils/role-name";
import { isUnreadRow, makeRunMap } from "@/features/logs/utils/rows";
import { boardOptions } from "@/lib/github/board";
import { logFilesOptions, logRunsOptions } from "@/lib/github/logs";
import { cancelRun, rerunRun } from "@/lib/github/run";
import { getRunStatus, type RunStatus } from "@/utils/run-status";
import listStyles from "./log-list.module.css";
import { LogTable } from "./log-table";
import type { LogRow, LogRowTarget, RunChange } from "@/features/logs/types";
import type { WorkflowRun } from "@/types/github";
import { StatusTone, type LogList as LogFileList } from "@/types/shared";

const MORE_READ_COUNT: number = 30;

const LOGS_DOCS_URL: string = `${ENGINE_REPOSITORY_URL}/blob/main/docs/flow.md#실행-로그`;

const NO_FILES: LogFileList = { files: [], isCut: false };

interface LogListProps {
  shownRole: RoleKey | "all";
  isPeriodicShown: boolean;
  targetKey: string;
}

export function LogList({ shownRole, isPeriodicShown, targetKey }: LogListProps): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  const logsQuery: UseQueryResult<LogFileList, Error> = useQuery(logFilesOptions());
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useQuery({ ...logRunsOptions(), select: makeRunMap });
  const rerunning: UseMutationResult<void, Error, number> = useMutation({ mutationFn: rerunRun, onSettled: reloadRuns });
  const canceling: UseMutationResult<void, Error, number> = useMutation({ mutationFn: cancelRun, onSettled: reloadRuns });
  const [runChange, setRunChange] = useState<RunChange | null>(null);
  const [extraReadCount, setExtraReadCount] = useState<number>(0);

  const { files, isCut }: LogFileList = logsQuery.data ?? NO_FILES;
  const { hasAnyRow, rows, days, checkingCount, unreadCount }: LogRowsView = useLogRows({
    files,
    runs: runsQuery.data ?? new Map(),
    shownRole,
    isPeriodicShown,
    targetKey,
    extraReadCount,
  });

  async function reloadRuns(): Promise<void> {
    await Promise.all([queryClient.invalidateQueries({ queryKey: boardOptions().queryKey }), queryClient.invalidateQueries({ queryKey: logRunsOptions().queryKey })]);
  }

  function readMore(): void {
    setExtraReadCount((previous: number): number => previous + MORE_READ_COUNT);
  }

  function closeRunChange(): void {
    setRunChange(null);
  }

  function confirmRunChange(change: RunChange): void {
    const mutation: UseMutationResult<void, Error, number> = change.kind === "cancel" ? canceling : rerunning;
    mutation.mutate(change.run.id, { onSettled: closeRunChange });
  }

  const isPending: boolean = logsQuery.isPending || runsQuery.isPending;
  const isChanging: boolean = rerunning.isPending || canceling.isPending;
  const canShowRows: boolean = !isPending && !logsQuery.isLoadingError;

  return (
    <>
      {!isPending && checkingCount > 0 ? (
        <p className={styles.hint}>
          로그 <span className="data">{checkingCount}</span>개를 더 확인하는 중이에요.
        </p>
      ) : (
        <></>
      )}
      {isPending && !logsQuery.isLoadingError ? <QueryLoading /> : <></>}
      {logsQuery.isLoadingError ? <QueryErrorNotice error={logsQuery.error} /> : <></>}
      {runsQuery.isLoadingError ? <QueryErrorNotice error={runsQuery.error} /> : <></>}
      <RefetchFailure isRefetchError={logsQuery.isRefetchError || runsQuery.isRefetchError} />
      {rerunning.isError ? <QueryErrorNotice error={rerunning.error} /> : <></>}
      {canceling.isError ? <QueryErrorNotice error={canceling.error} /> : <></>}
      {canShowRows && files.length === 0 ? <NoLogs isCompact={hasAnyRow} /> : <></>}
      {canShowRows && rows.length > 0 ? <RunCounts rows={rows} /> : <></>}
      {canShowRows && (hasAnyRow || files.length > 0) ? (
        <LogTable days={days} isCut={isCut} unreadCount={unreadCount} emptyText={getEmptyText(shownRole, targetKey)} isChanging={isChanging} onChangeRun={setRunChange} onReadMore={readMore} />
      ) : (
        <></>
      )}
      {runChange !== null ? <RunChangeDialog change={runChange} isPending={isChanging} onConfirm={(): void => confirmRunChange(runChange)} onClose={closeRunChange} /> : <></>}
    </>
  );
}

function getEmptyText(shownRole: RoleKey | "all", targetKey: string): string {
  if (targetKey !== "") {
    return "이 대상의 로그가 없어요.";
  }
  return shownRole === "all" ? "아직 로그가 없어요." : `${getRoleName(shownRole)} 로그가 아직 없어요.`;
}

function RunCounts({ rows }: { rows: LogRow[] }): JSX.Element {
  const readRows: LogRow[] = rows.filter((row: LogRow): boolean => !isUnreadRow(row));
  const statuses: RunStatus[] = readRows.map((row: LogRow): RunStatus => getRunStatus(row.state));
  const runningCount: number = statuses.filter((status: RunStatus): boolean => !status.isFinished).length;
  const failedCount: number = statuses.filter((status: RunStatus): boolean => status.tone === StatusTone.FAILED).length;
  return (
    <p className={listStyles.ink} aria-live="polite">
      실행 <span className="data">{rows.length}</span>번 · 도는 중 <span className="data">{runningCount}</span> · 실패한 실행 <span className="data">{failedCount}</span>
    </p>
  );
}

function NoLogs({ isCompact }: { isCompact: boolean }): JSX.Element {
  return (
    <EmptyState
      compact={isCompact}
      title="아직 로그가 없어요."
      description={
        <>
          실행이 끝나면 여기에 쌓여요. 계속 비어 있으면{" "}
          <a href={LOGS_DOCS_URL} target="_blank" rel="noopener noreferrer">
            로그 설정 문서 보기(새 탭)
          </a>
        </>
      }
    />
  );
}

interface RunChangeDialogProps {
  change: RunChange;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

function RunChangeDialog({ change, isPending, onConfirm, onClose }: RunChangeDialogProps): JSX.Element {
  const targetName: string = getRunTargetName(change.run);
  if (change.kind === "rerun") {
    return (
      <ConfirmDialog title={`${change.roleName} 실행을 다시 돌릴까요?`} confirmLabel="다시 돌리기" isPending={isPending} onConfirm={onConfirm} onClose={onClose}>
        <p>
          <span className="data">{targetName}</span> 의 {change.roleName} 실행을 처음부터 다시 돌려요.
        </p>
      </ConfirmDialog>
    );
  }
  return (
    <ConfirmDialog title={`${change.roleName} 실행을 취소할까요?`} confirmLabel="실행 취소" isPending={isPending} onConfirm={onConfirm} onClose={onClose}>
      <p>
        <span className="data">{targetName}</span> 에서 하던 일이 멈춰요.
      </p>
      <ul>
        <li>아직 올리지 않은 변경은 사라져요.</li>
        <li>일꾼, 테스터, 리뷰어의 실행이면 이슈나 PR 에 실패 알림 댓글이 남아요.</li>
        <li>PR 에서 돌던 실행이면 그 PR 은 멈춤 상태가 되어 자동화가 더 손대지 않아요.</li>
      </ul>
    </ConfirmDialog>
  );
}

function getRunTargetName(run: WorkflowRun): string {
  const target: LogRowTarget | null = parseRunTarget(run.display_title);
  return target === null ? run.display_title : getTargetLabel(target);
}
