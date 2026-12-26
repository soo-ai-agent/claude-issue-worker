import type { JSX } from "react";

import type { LogRow } from "@/features/logs/types/log-row";
import { getRoleName } from "@/features/logs/utils/role-name";
import list from "./log-list.module.css";

export function LogRoleCell({ row }: { row: LogRow }): JSX.Element {
  if (row.isPeriodic) {
    return <span className={list.ink}>주기 점검</span>;
  }
  const attempt: number = row.files[0]?.attempt ?? 1;
  return (
    <>
      <span className={list.ink}>{getRoleName(row.role)}</span>
      {attempt > 1 ? <span className="data-muted"> · {attempt}번째 시도</span> : null}
    </>
  );
}
