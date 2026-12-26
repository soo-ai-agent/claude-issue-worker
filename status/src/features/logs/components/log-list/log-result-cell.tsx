import type { JSX } from "react";

import type { LogFileResult } from "@/features/logs/types/log-file-result";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import { roleName } from "@/features/logs/utils/role-name";
import { statusOfRun } from "@/utils/run-status";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";
import { LogFileResultText } from "./log-file-result";

/** 「한 일」 칸입니다. 주기 점검 줄은 역할마다 한 줄씩 보여요. */
export function LogResultCell({ item }: { item: LogListItem }): JSX.Element {
  if (item.results.length === 0) {
    // 로그가 없는 실행이에요. 줄표면 결과가 없다는 뜻으로 읽혀서 까닭을 적어요
    return <span className={own.hint}>{item.row.run !== null && statusOfRun(item.row.run).isFinished ? "로그 없음" : "끝나면 올라와요"}</span>;
  }
  if (!item.row.isPeriodic) {
    return <LogFileResultText result={item.results[0]} withHandoff />;
  }
  return (
    <ul className={list.periodicResults}>
      {item.results.map((result: LogFileResult): JSX.Element => (
        <li key={result.file.role}>
          <span className={list.periodicRole}>{roleName(result.file.role)}</span> <LogFileResultText result={result} withHandoff={false} />
        </li>
      ))}
    </ul>
  );
}
