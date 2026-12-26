import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import type { LogListDay } from "@/features/logs/types/log-list-day";
import type { LogListResult } from "@/features/logs/types/log-list-body";
import type { RunChange } from "@/features/logs/types/run-change";
import styles from "@/components/ui/data-table.module.css";
import own from "@/features/logs/components/logs.module.css";
import { LogDayBody } from "./log-day-body";
import list from "./log-list.module.css";

interface LogTableProps {
  readonly result: LogListResult;
  readonly emptyText: string;
  readonly isChanging: boolean;
  readonly onChangeRun: (change: RunChange) => void;
  readonly onReadMore: () => void;
}

export function LogTable({ result, emptyText, isChanging, onChangeRun, onReadMore }: LogTableProps): JSX.Element {
  return (
    <div className={styles.scroll}>
      {result.isTruncated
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
        {result.days.map((day: LogListDay): JSX.Element => (
          <LogDayBody key={day.label} day={day} isChanging={isChanging} onChangeRun={onChangeRun} />
        ))}
      </table>
      {result.unreadCount === 0
        ? null
        : (
          <p className={`${own.note} ${list.more}`}>
            오래된 로그 <span className="data">{result.unreadCount}</span>개는 한 일을 아직 읽지 않았어요.{" "}
            <Button onClick={onReadMore}>더 읽기</Button>
          </p>
        )}
      {result.rowCount === 0 ? <div className={styles.empty}><p>{emptyText}</p></div> : null}
    </div>
  );
}
