import { useMutation, useQuery, useQueryClient, type QueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ENGINE_REPOSITORY_URL } from "@/config/dashboard";
import type { Role } from "@/config/engine";
import styles from "@/features/logs/components/logs.module.css";
import { useLogRows } from "@/features/logs/hooks/use-log-rows";
import { getTargetKey, getTargetLabel, parseRunTarget } from "@/features/logs/utils/log-target";
import { makeRunMap } from "@/features/logs/utils/rows";
import { boardOptions } from "@/lib/github/board";
import { logRunsOptions } from "@/lib/github/logs";
import { cancelRun, rerunRun } from "@/lib/github/run";
import { getRunStatus, type RunStatus } from "@/utils/run-status";
import listStyles from "./log-list.module.css";
import { LogTable } from "./log-table";
import type { LogRow } from "@/features/logs/types/log-row";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { LogRunState } from "@/features/logs/types/log-run-state";
import type { RunChange } from "@/features/logs/types/run-change";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";
import { StatusTone } from "@/types/status-tone";
import baseStyles from "@/components/ui/base.module.css";
import { useGetLogFiles } from "@/hooks/use-get-log-files";

const MORE_READ_COUNT: number = 30;

const LOGS_DOCS_URL: string = `${ENGINE_REPOSITORY_URL}/blob/main/docs/flow.md#실행-로그`;

interface LogListProps {
  role: Role | undefined;
  isPeriodicShown: boolean;
  target: LogRowTarget | null;
}

export function LogList({ role, isPeriodicShown, target }: LogListProps): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  const logsQuery = useGetLogFiles();
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useQuery({ ...logRunsOptions(), select: makeRunMap });
  const rerun: UseMutationResult<void, Error, number> = useMutation({ mutationFn: rerunRun, onSettled: reloadRuns });
  const cancel: UseMutationResult<void, Error, number> = useMutation({ mutationFn: cancelRun, onSettled: reloadRuns });
  const [runChange, setRunChange] = useState<RunChange | null>(null);
  const [extraReadCount, setExtraReadCount] = useState<number>(0);

  const files: LogFile[] = logsQuery.data?.files ?? [];
  const { hasAnyRow, rows, days, checkingCount, unreadCount } = useLogRows({
    files,
    runs: runsQuery.data ?? new Map(),
    role,
    isPeriodicShown,
    targetKey: target === null ? null : getTargetKey(target),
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
    const mutation: UseMutationResult<void, Error, number> = change.kind === "cancel" ? cancel : rerun;
    mutation.mutate(change.run.id, { onSettled: closeRunChange });
  }

  const isPending: boolean = logsQuery.isPending || runsQuery.isPending;
  const canShowRows: boolean = logsQuery.data !== undefined && !runsQuery.isPending;

  return (
    <>
      {!isPending && checkingCount > 0 ? (
        <p className={styles.hint}>
          로그 <span className={baseStyles.data}>{checkingCount}</span>개를 더 확인하는 중이에요.
        </p>
      ) : (
        <></>
      )}
      {isPending && !logsQuery.isLoadingError ? <QueryLoading /> : <></>}
      {logsQuery.isLoadingError ? <QueryErrorNotice error={logsQuery.error} /> : <></>}
      {runsQuery.isLoadingError ? <QueryErrorNotice error={runsQuery.error} /> : <></>}
      <RefetchFailure isRefetchError={logsQuery.isRefetchError || runsQuery.isRefetchError} />
      {rerun.isError ? <QueryErrorNotice error={rerun.error} /> : <></>}
      {cancel.isError ? <QueryErrorNotice error={cancel.error} /> : <></>}
      {canShowRows && files.length === 0 ? <NoLogs isCompact={hasAnyRow} /> : <></>}
      {canShowRows && rows.length > 0 ? <RunCounts rows={rows} /> : <></>}
      {canShowRows && logsQuery.data !== undefined && (hasAnyRow || files.length > 0) ? (
        <LogTable
          days={days}
          isCut={logsQuery.data.isCut}
          unreadCount={unreadCount}
          emptyText={getEmptyText(role, target)}
          isChanging={rerun.isPending || cancel.isPending}
          onChangeRun={setRunChange}
          onReadMore={readMore}
        />
      ) : (
        <></>
      )}
      {runChange !== null ? (
        <RunChangeDialog change={runChange} isPending={runChange.kind === "cancel" ? cancel.isPending : rerun.isPending} onConfirm={(): void => confirmRunChange(runChange)} onClose={closeRunChange} />
      ) : (
        <></>
      )}
    </>
  );
}

function getEmptyText(role: Role | undefined, target: LogRowTarget | null): string {
  if (target !== null) {
    return "이 대상의 로그가 없어요.";
  }
  return role === undefined ? "아직 로그가 없어요." : `${role.name} 로그가 아직 없어요.`;
}

function RunCounts({ rows }: { rows: LogRow[] }): JSX.Element {
  const states: LogRunState[] = rows.map((row: LogRow): LogRunState | null => row.state).filter((state: LogRunState | null): state is LogRunState => state !== null);
  const statuses: RunStatus[] = states.map((state: LogRunState): RunStatus => getRunStatus(state));
  const runningCount: number = statuses.filter((status: RunStatus): boolean => !status.isFinished).length;
  const failedCount: number = statuses.filter((status: RunStatus): boolean => status.tone === StatusTone.FAILED).length;
  return (
    <p className={listStyles.ink} aria-live="polite">
      실행 <span className={baseStyles.data}>{rows.length}</span>번 · 도는 중 <span className={baseStyles.data}>{runningCount}</span> · 실패한 실행{" "}
      <span className={baseStyles.data}>{failedCount}</span>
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
          <span className={baseStyles.data}>{targetName}</span> 의 {change.roleName} 실행을 처음부터 다시 돌려요.
        </p>
      </ConfirmDialog>
    );
  }
  return (
    <ConfirmDialog title={`${change.roleName} 실행을 취소할까요?`} confirmLabel="실행 취소" isPending={isPending} onConfirm={onConfirm} onClose={onClose}>
      <p>
        <span className={baseStyles.data}>{targetName}</span> 에서 하던 일이 멈춰요.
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
