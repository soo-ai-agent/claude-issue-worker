import type { JSX } from "react";

import type { LogRow } from "@/features/logs/types/log-row";
import { roleName } from "@/features/logs/utils/role-name";
import list from "./log-list.module.css";

/** 「역할」 칸입니다. 다시 돌린 실행은 몇 번째 시도인지도 적어요. */
export function LogRoleCell({ row }: { row: LogRow }): JSX.Element {
  if (row.isPeriodic) {
    return <span className={list.ink}>주기 점검</span>;
  }
  const attempt: number = row.files[0]?.attempt ?? 1;
  return (
    <>
      <span className={list.ink}>{roleName(row.role)}</span>
      {attempt > 1 ? <span className="data-muted"> · {attempt}번째 시도</span> : null}
    </>
  );
}
