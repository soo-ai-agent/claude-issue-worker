import type { JSX } from "react";

import { LogEntryView } from "@/features/workspace/components/log-entry";
import { type LogBodyView, type EntryRow, useLogBody } from "@/features/workspace/hooks/use-log-body";
import styles from "./full-log-view.module.css";

interface LogBodyProps {
  readonly text: string | null;
  readonly limit?: number;
  readonly compact?: boolean;
  readonly wrap?: boolean;
}

export function LogBody({text, limit, compact = false, wrap = true}: LogBodyProps): JSX.Element {
  const body: LogBodyView = useLogBody(text, limit ?? null);
  if (text === null) {
    return <p className={styles.note}>이 차례는 전체 기록이 없어요. 중간에 멈췄거나 기록 기능이 생기기 전에 돈 실행이에요.</p>;
  }
  return (
    <>
      {body.hiddenCount === 0 ? <></> : <p className={styles.note}>앞의 {body.hiddenCount}개 항목은 줄이고 마지막 {limit}개만 보여요. 전체는 다운로드해서 보세요.</p>}
      <div className={styles.terminal} data-wrap={wrap ? undefined : "false"}>
        {body.rows.map((row: EntryRow): JSX.Element => <LogEntryView key={row.id} entry={row.entry} compact={compact} />)}
      </div>
    </>
  );
}
