import type { JSX } from "react";
import { Link } from "react-router-dom";

import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { runUrl } from "@/config/dashboard";
import { logPath } from "@/config/paths";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { RunChange } from "@/features/logs/types/run-change";
import { roleName } from "@/features/logs/utils/role-name";
import type { LogFile } from "@/types/log-file";
import { runKeyOf } from "@/utils/log-file";
import { type RunStatus, statusOfRun } from "@/utils/run-status";
import { clockText, fullTimeText } from "@/utils/time";
import styles from "@/components/ui/data-table.module.css";
import list from "./log-list.module.css";
import { LogResultCell } from "./log-result-cell";
import { LogRoleCell } from "./log-role-cell";
import { LogRunButton } from "./log-run-button";
import { LogTargetCell } from "./log-target-cell";

interface LogRowViewProps {
  readonly item: LogListItem;
  // 요청을 보내는 중이면 모든 줄의 버튼을 잠가요
  readonly isChanging: boolean;
  readonly onChangeRun: (change: RunChange) => void;
}

/** 목록의 한 줄입니다. 시각, 역할, 대상, 상태, 한 일, 동작 순서예요. */
export function LogRowView({ item, isChanging, onChangeRun }: LogRowViewProps): JSX.Element {
  const status: RunStatus | null = item.row.state === null ? null : statusOfRun(item.row.state);
  return (
    <tr>
      <td className={styles.meta}>
        {item.row.started === null
          ? <NoValue />
          : <time dateTime={item.row.started} title={fullTimeText(item.row.started)}>{clockText(item.row.started)}</time>}
      </td>
      <td><LogRoleCell row={item.row} /></td>
      <td><LogTargetCell item={item} /></td>
      <td>{status === null ? <NoValue /> : <StatusBadge tone={status.tone} label={status.label} />}</td>
      <td><LogResultCell item={item} /></td>
      <td className={list.stick}>
        <div className={styles.actions}>
          {item.row.files.map((file: LogFile): JSX.Element => (
            <Link key={file.role} to={logPath(file.role, runKeyOf(file))} aria-label={`${roleName(file.role)} ${file.runId} 로그 보기`}>
              {item.row.isPeriodic ? roleName(file.role) : "로그"}
            </Link>
          ))}
          {/* 로그가 있으면 로그 화면에 GitHub Actions 로 가는 버튼이 있어요. 로그가 없는 실행만 여기서 바로 가요 */}
          {item.row.files.length === 0
            ? <a href={runUrl(item.row.runId)} target="_blank" rel="noopener noreferrer" aria-label={`${roleName(item.row.role)} ${item.row.runId} GitHub Actions 에서 보기(새 탭)`}>GitHub</a>
            : null}
          {item.canChangeRun && item.row.run !== null
            ? <LogRunButton run={item.row.run} role={item.row.role} isChanging={isChanging} onChangeRun={onChangeRun} />
            : null}
        </div>
      </td>
    </tr>
  );
}
