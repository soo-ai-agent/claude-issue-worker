import type { JSX } from "react";
import { Link } from "react-router-dom";

import { getLogPath } from "@/config/paths";
import { LOG_COLUMN_COUNT } from "@/features/logs/utils/log-table";
import { getRoleName } from "@/features/logs/utils/role-name";
import type { LogFile } from "@/types/log-file";
import { getRunKey } from "@/utils/log-file";
import list from "./log-list.module.css";

interface LogUnreadRowsProps {
  readonly rowCount: number;
  readonly files: readonly LogFile[];
}

export function LogUnreadRows({ rowCount, files }: LogUnreadRowsProps): JSX.Element {
  return (
    <tr>
      <td colSpan={LOG_COLUMN_COUNT}>
        <details className={list.unread}>
          <summary>정보를 읽지 못한 로그 <span className="data">{rowCount}</span>개</summary>
          <span className={list.views}>
            {files.map((file: LogFile): JSX.Element => (
              <Link key={`${file.role}/${getRunKey(file)}`} to={getLogPath(file.role, getRunKey(file))}>
                {getRoleName(file.role)} <span className="data">{file.runId}</span>
              </Link>
            ))}
          </span>
        </details>
      </td>
    </tr>
  );
}
