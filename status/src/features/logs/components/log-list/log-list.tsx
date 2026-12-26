import { type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { NoLogs } from "@/features/logs/components/no-logs";
import { RunChangeDialog } from "@/features/logs/components/run-change-dialog";
import { ALL_ROLES } from "@/features/logs/hooks/use-log-filter";
import { type LogListView, useLogList } from "@/features/logs/hooks/use-log-list";
import type { LogListDay } from "@/features/logs/types/log-list-day";
import type { RunChange } from "@/features/logs/types/run-change";
import { getRoleName } from "@/features/logs/utils/role-name";
import styles from "@/components/ui/data-table.module.css";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";
import { LogDayBody } from "./log-day-body";

export function LogList(): JSX.Element {
  const logs: LogListView = useLogList();
  const [runChange, setRunChange] = useState<RunChange | null>(null);

  function closeRunChange(): void {
    setRunChange(null);
  }

  function confirmRunChange(): void {
    if (runChange !== null) {
      logs.changeRun.change(runChange, closeRunChange);
    }
  }

  return (
    <>
      {logs.checkingCount === 0
        ? null
        : <p className={own.hint}>로그 <span className="data">{logs.checkingCount}</span>개를 더 확인하는 중이에요.</p>}
      {logs.isLoading ? <QueryLoading /> : null}
      {logs.logsError === null ? null : <QueryErrorNotice error={logs.logsError} />}
      {logs.runsError === null ? null : <QueryErrorNotice error={logs.runsError} />}
      <RefetchFailure isRefetchError={logs.isRefetchError} />
      {logs.changeRun.rerunError === null ? null : <QueryErrorNotice error={logs.changeRun.rerunError} />}
      {logs.changeRun.cancelError === null ? null : <QueryErrorNotice error={logs.changeRun.cancelError} />}
      {logs.body.status === "success" && logs.body.hasNoLogs ? <NoLogs compact={logs.body.isNoLogsCompact} /> : null}
      {logs.body.status === "success" && logs.body.rowCount > 0
        ? (
          <p className={list.ink} aria-live="polite">
            실행 <span className="data">{logs.body.rowCount}</span>번 · 도는 중 <span className="data">{logs.body.runningCount}</span> · 실패 <span className="data">{logs.body.failedCount}</span>
          </p>
        )
        : null}
      {logs.body.status === "success" && logs.body.hasTable
        ? (
          <div className={styles.scroll}>
            {logs.body.isTruncated
              ? <p className={own.truncated}>로그가 너무 많아 오래된 것은 빠졌을 수 있어요.</p>
              : null}
            <table className={styles.table} aria-label="실행과 로그">
              <thead>
                <tr>
                  <th scope="col">시각</th>
                  <th scope="col">역할</th>
                  <th scope="col">대상</th>
                  <th scope="col">상태</th>
                  <th scope="col">한 일</th>
                  <th scope="col"><span className="sr-only">동작</span></th>
                </tr>
              </thead>
              {logs.body.days.map((day: LogListDay): JSX.Element => (
                <LogDayBody
                  key={day.label}
                  day={day}
                  isChanging={logs.changeRun.isRerunning || logs.changeRun.isCancelling}
                  onChangeRun={setRunChange}
                />
              ))}
            </table>
            {logs.body.unreadCount === 0
              ? null
              : (
                <p className={`${own.note} ${list.more}`}>
                  오래된 로그 <span className="data">{logs.body.unreadCount}</span>개는 한 일을 아직 읽지 않았어요.{" "}
                  <Button onClick={logs.readMore}>더 읽기</Button>
                </p>
              )}
            {logs.body.rowCount === 0
              ? (
                <div className={styles.empty}>
                  <p>{logs.hasTarget ? "이 대상의 로그가 없어요." : logs.role === ALL_ROLES ? "아직 로그가 없어요." : `${getRoleName(logs.role)} 로그가 아직 없어요.`}</p>
                </div>
              )
              : null}
          </div>
        )
        : null}
      {runChange === null ? null : (
        <RunChangeDialog
          change={runChange}
          isPending={runChange.kind === "cancel" ? logs.changeRun.isCancelling : logs.changeRun.isRerunning}
          onConfirm={confirmRunChange}
          onClose={closeRunChange}
        />
      )}
    </>
  );
}
