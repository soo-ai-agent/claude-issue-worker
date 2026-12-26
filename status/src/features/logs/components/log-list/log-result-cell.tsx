import type { JSX } from "react";

import type { LogFileResult } from "@/features/logs/types/log-file-result";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import { getRoleName } from "@/features/logs/utils/role-name";
import { getRunStatus } from "@/utils/run-status";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";
import { LogSummaryText } from "./log-summary-text";

export function LogResultCell({ item }: { item: LogListItem }): JSX.Element {
  if (item.results.length === 0) {
    const isFinished: boolean = item.row.run !== null && getRunStatus(item.row.run).isFinished;
    return <span className={own.hint}>{isFinished ? "로그 없음" : "끝나면 올라와요"}</span>;
  }
  if (!item.row.isPeriodic) {
    return <LogSummaryText state={item.results[0].summaryState} withHandoff />;
  }
  return (
    <ul className={list.periodicResults}>
      {item.results.map((result: LogFileResult): JSX.Element => (
        <li key={result.file.role}>
          <span className={list.periodicRole}>{getRoleName(result.file.role)}</span> <LogSummaryText state={result.summaryState} withHandoff={false} />
        </li>
      ))}
    </ul>
  );
}
