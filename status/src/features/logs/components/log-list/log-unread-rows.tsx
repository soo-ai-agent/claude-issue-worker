import type { JSX } from "react";
import { Link } from "react-router-dom";

import { logPath } from "@/config/paths";
import { LOG_COLUMN_COUNT } from "@/features/logs/utils/log-table";
import { roleName } from "@/features/logs/utils/role-name";
import type { LogFile } from "@/types/log-file";
import { runKeyOf } from "@/utils/log-file";
import list from "./log-list.module.css";

interface LogUnreadRowsProps {
  // 접은 줄의 수
  readonly rowCount: number;
  readonly files: readonly LogFile[];
}

/** 시각·상태·대상을 모두 모르는 줄은 줄표만 늘어놓지 않고 한 줄로 접어 둬요. 펼치면 로그로 가는 링크예요. */
export function LogUnreadRows({ rowCount, files }: LogUnreadRowsProps): JSX.Element {
  return (
    <tr>
      <td colSpan={LOG_COLUMN_COUNT}>
        <details className={list.unread}>
          <summary>정보를 읽지 못한 로그 <span className="data">{rowCount}</span>개</summary>
          <span className={list.views}>
            {files.map((file: LogFile): JSX.Element => (
              <Link key={`${file.role}/${runKeyOf(file)}`} to={logPath(file.role, runKeyOf(file))}>
                {roleName(file.role)} <span className="data">{file.runId}</span>
              </Link>
            ))}
          </span>
        </details>
      </td>
    </tr>
  );
}
