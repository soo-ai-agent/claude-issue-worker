import { useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { NoLogs } from "@/features/logs/components/no-logs";
import { RunChangeDialog } from "@/features/logs/components/run-change-dialog";
import { ALL_ROLES } from "@/features/logs/hooks/use-log-filter";
import { useLogList } from "@/features/logs/hooks/use-log-list";
import type { RunChange } from "@/features/logs/types/run-change";
import { getRoleName } from "@/features/logs/utils/role-name";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";
import { LogTable } from "./log-table";

function getEmptyText(role: string, hasTarget: boolean): string {
  if (hasTarget) {
    return "이 대상의 로그가 없어요.";
  }
  return role === ALL_ROLES ? "아직 로그가 없어요." : `${getRoleName(role)} 로그가 아직 없어요.`;
}

export function LogList() {
  const logs = useLogList();
  const [runChange, setRunChange] = useState<RunChange | null>(null);

  function closeRunChange() {
    setRunChange(null);
  }

  function confirmRunChange() {
    if (runChange !== null) {
      logs.changeRun.change(runChange, closeRunChange);
    }
  }

  return (
    <>
      {logs.checkingCount === 0 ? null : (
        <p className={own.hint}>
          로그 <span className="data">{logs.checkingCount}</span>개를 더 확인하는 중이에요.
        </p>
      )}
      {logs.isLoading ? <QueryLoading /> : null}
      {logs.logsError === null ? null : <QueryErrorNotice error={logs.logsError} />}
      {logs.runsError === null ? null : <QueryErrorNotice error={logs.runsError} />}
      <RefetchFailure isRefetchError={logs.isRefetchError} />
      {logs.changeRun.rerunError === null ? null : (
        <QueryErrorNotice error={logs.changeRun.rerunError} />
      )}
      {logs.changeRun.cancelError === null ? null : (
        <QueryErrorNotice error={logs.changeRun.cancelError} />
      )}
      {logs.body.status === "success" && logs.body.hasNoLogs ? (
        <NoLogs compact={logs.body.isNoLogsCompact} />
      ) : null}
      {logs.body.status === "success" && logs.body.rowCount > 0 ? (
        <p className={list.ink} aria-live="polite">
          실행 <span className="data">{logs.body.rowCount}</span>번 · 도는 중{" "}
          <span className="data">{logs.body.runningCount}</span> · 실패{" "}
          <span className="data">{logs.body.failedCount}</span>
        </p>
      ) : null}
      {logs.body.status === "success" && logs.body.hasTable ? (
        <LogTable
          result={logs.body}
          emptyText={getEmptyText(logs.role, logs.hasTarget)}
          isChanging={logs.changeRun.isRerunning || logs.changeRun.isCancelling}
          onChangeRun={setRunChange}
          onReadMore={logs.readMore}
        />
      ) : null}
      {runChange === null ? null : (
        <RunChangeDialog
          change={runChange}
          isPending={
            runChange.kind === "cancel" ? logs.changeRun.isCancelling : logs.changeRun.isRerunning
          }
          onConfirm={confirmRunChange}
          onClose={closeRunChange}
        />
      )}
    </>
  );
}
