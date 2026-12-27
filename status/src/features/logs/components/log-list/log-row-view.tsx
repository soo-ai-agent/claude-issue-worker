import { Link } from "react-router-dom";

import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { getRunUrl } from "@/config/dashboard";
import { getLogPath } from "@/config/paths";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { RunChange } from "@/features/logs/types/run-change";
import { getRoleName } from "@/features/logs/utils/role-name";
import { getRunKey } from "@/utils/log-file";
import { getRunStatus } from "@/utils/run-status";
import { getClockText, getFullTimeText } from "@/utils/time";
import styles from "@/components/ui/data-table.module.css";
import list from "./log-list.module.css";
import { LogResultCell } from "./log-result-cell";
import { LogRoleCell } from "./log-role-cell";
import { LogRunButton } from "./log-run-button";
import { LogTargetCell } from "./log-target-cell";

interface LogRowViewProps {
  item: LogListItem;
  isChanging: boolean;
  onChangeRun: (change: RunChange) => void;
}

export function LogRowView({ item, isChanging, onChangeRun }: LogRowViewProps) {
  const status = item.row.state === null ? null : getRunStatus(item.row.state);
  return (
    <tr>
      <td className={styles.meta}>
        {item.row.started === null ? (
          <NoValue />
        ) : (
          <time dateTime={item.row.started} title={getFullTimeText(item.row.started)}>
            {getClockText(item.row.started)}
          </time>
        )}
      </td>
      <td>
        <LogRoleCell row={item.row} />
      </td>
      <td>
        <LogTargetCell item={item} />
      </td>
      <td>
        {status === null ? <NoValue /> : <StatusBadge tone={status.tone} label={status.label} />}
      </td>
      <td>
        <LogResultCell item={item} />
      </td>
      <td className={list.stick}>
        <div className={styles.actions}>
          {item.row.files.map((file) => (
            <Link
              key={file.role}
              to={getLogPath(file.role, getRunKey(file))}
              aria-label={`${getRoleName(file.role)} ${file.runId} 로그 보기`}
            >
              {item.row.isPeriodic ? getRoleName(file.role) : "로그"}
            </Link>
          ))}
          {item.row.files.length === 0 ? (
            <a
              href={getRunUrl(item.row.runId)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${getRoleName(item.row.role)} ${item.row.runId} GitHub Actions 에서 보기(새 탭)`}
            >
              GitHub
            </a>
          ) : null}
          {item.canChangeRun && item.row.run !== null ? (
            <LogRunButton
              run={item.row.run}
              role={item.row.role}
              isChanging={isChanging}
              onChangeRun={onChangeRun}
            />
          ) : null}
        </div>
      </td>
    </tr>
  );
}
