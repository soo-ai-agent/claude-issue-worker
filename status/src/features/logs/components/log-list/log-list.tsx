// 로그 목록. 받는 중과 실패를 알리고, 실행마다 한 줄씩 표로 보여 주고, 실행을 다시 돌리거나 취소한다
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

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
import { logFilesOptions, logRunsOptions } from "@/lib/github/logs";
import { cancelRun, rerunRun } from "@/lib/github/run";
import { getRunStatus } from "@/utils/run-status";
import listStyles from "./log-list.module.css";
import { LogTable } from "./log-table";
import type { LogRow, LogRowTarget, RunChange } from "@/features/logs/types";
import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/shared";

// 「더 읽기」를 누를 때마다 더 읽는 로그 수
const MORE_READ_COUNT = 30;

const LOGS_DOCS_URL = `${ENGINE_REPOSITORY_URL}/blob/main/docs/flow.md#실행-로그`;

interface LogListProps {
  // 없으면 모든 역할을 보인다
  role: Role | undefined;
  showPeriodic: boolean;
  target: LogRowTarget | null;
}

export function LogList({ role, showPeriodic, target }: LogListProps) {
  const queryClient = useQueryClient();
  const logsQuery = useQuery(logFilesOptions());
  const runsQuery = useQuery({ ...logRunsOptions(), select: makeRunMap });
  const rerun = useMutation({ mutationFn: rerunRun, onSettled: reloadRuns });
  const cancel = useMutation({ mutationFn: cancelRun, onSettled: reloadRuns });
  // 다시 돌릴지 취소할지 묻는 창을 띄운 실행
  const [runChange, setRunChange] = useState<RunChange | null>(null);
  const [extraReadCount, setExtraReadCount] = useState(0);

  const files = logsQuery.data?.files ?? [];
  const { hasAnyRow, rows, days, checkingCount, unreadCount } = useLogRows({
    files,
    runs: runsQuery.data ?? new Map(),
    role,
    showPeriodic,
    targetKey: target === null ? null : getTargetKey(target),
    extraReadCount,
  });

  async function reloadRuns() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: boardOptions().queryKey }),
      queryClient.invalidateQueries({ queryKey: logRunsOptions().queryKey }),
    ]);
  }

  function readMore() {
    setExtraReadCount((previous) => previous + MORE_READ_COUNT);
  }

  function closeRunChange() {
    setRunChange(null);
  }

  function confirmRunChange(change: RunChange) {
    const mutation = change.kind === "cancel" ? cancel : rerun;
    mutation.mutate(change.run.id, { onSettled: closeRunChange });
  }

  const isPending = logsQuery.isPending || runsQuery.isPending;
  const canShowRows = logsQuery.data !== undefined && !runsQuery.isPending;

  return (
    <>
      {!isPending && checkingCount > 0 && (
        <p className={styles.hint}>
          로그 <span className="data">{checkingCount}</span>개를 더 확인하는 중이에요.
        </p>
      )}
      {isPending && !logsQuery.isLoadingError && <QueryLoading />}
      {logsQuery.isLoadingError && <QueryErrorNotice error={logsQuery.error} />}
      {runsQuery.isLoadingError && <QueryErrorNotice error={runsQuery.error} />}
      <RefetchFailure isRefetchError={logsQuery.isRefetchError || runsQuery.isRefetchError} />
      {rerun.isError && <QueryErrorNotice error={rerun.error} />}
      {cancel.isError && <QueryErrorNotice error={cancel.error} />}
      {canShowRows && files.length === 0 && <NoLogs isCompact={hasAnyRow} />}
      {canShowRows && rows.length > 0 && <RunCounts rows={rows} />}
      {canShowRows && (hasAnyRow || files.length > 0) && (
        <LogTable
          days={days}
          isCut={logsQuery.data.isCut}
          unreadCount={unreadCount}
          emptyText={getEmptyText(role, target)}
          isChanging={rerun.isPending || cancel.isPending}
          onChangeRun={setRunChange}
          onReadMore={readMore}
        />
      )}
      {runChange !== null && (
        <RunChangeDialog
          change={runChange}
          isPending={runChange.kind === "cancel" ? cancel.isPending : rerun.isPending}
          onConfirm={() => confirmRunChange(runChange)}
          onClose={closeRunChange}
        />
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

function RunCounts({ rows }: { rows: LogRow[] }) {
  const states = rows.map((row) => row.state).filter((state) => state !== null);
  const statuses = states.map((state) => getRunStatus(state));
  const runningCount = statuses.filter((status) => !status.isFinished).length;
  const failedCount = statuses.filter((status) => status.tone === StatusTone.FAILED).length;
  return (
    <p className={listStyles.ink} aria-live="polite">
      실행 <span className="data">{rows.length}</span>번 · 도는 중{" "}
      <span className="data">{runningCount}</span> · 실패한 실행{" "}
      <span className="data">{failedCount}</span>
    </p>
  );
}

function NoLogs({ isCompact }: { isCompact: boolean }) {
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

function RunChangeDialog({ change, isPending, onConfirm, onClose }: RunChangeDialogProps) {
  const targetName = getRunTargetName(change.run);
  if (change.kind === "rerun") {
    return (
      <ConfirmDialog
        title={`${change.roleName} 실행을 다시 돌릴까요?`}
        confirmLabel="다시 돌리기"
        isPending={isPending}
        onConfirm={onConfirm}
        onClose={onClose}
      >
        <p>
          <span className="data">{targetName}</span> 의 {change.roleName} 실행을 처음부터 다시
          돌려요.
        </p>
      </ConfirmDialog>
    );
  }
  return (
    <ConfirmDialog
      title={`${change.roleName} 실행을 취소할까요?`}
      confirmLabel="실행 취소"
      isPending={isPending}
      onConfirm={onConfirm}
      onClose={onClose}
    >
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

// 확인 창에 적을 대상. 예: 「claude-work code issue #9」 → 「이슈 #9」
// 실행 이름에서 대상을 읽지 못하면 실행 이름을 그대로 쓴다
function getRunTargetName(run: WorkflowRun): string {
  const target = parseRunTarget(run.display_title);
  return target === null ? run.display_title : getTargetLabel(target);
}
