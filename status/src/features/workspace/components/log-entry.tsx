import type { JSX } from "react";

import { LogOutput } from "@/features/workspace/components/log-output";
import { type LogEntry, LogKind } from "@/features/workspace/utils/full-log";
import { entryTitleOf } from "@/features/workspace/utils/log-output";
import styles from "./full-log-view.module.css";

/** 터미널의 한 덩어리입니다. ⏺ 줄(말, 도구 호출)과 그 아래 결과, 또는 결과만 그려요. */
export function LogEntryView({entry, compact}: { entry: LogEntry; compact: boolean }): JSX.Element {
  if (entry.kind === LogKind.RESULT) {
    return <LogOutput entry={entry} compact={compact} />;
  }
  return (
    <div className={styles.entry} data-kind={entry.kind} data-error={entry.isError ? "true" : undefined}>
      <div className={styles.head}>
        <span className={styles.dot} aria-hidden="true">⏺</span>
        {/* 접을 때 여러 줄 도구 입력(heredoc Bash)은 첫 줄만. Claude 의 말은 그대로 */}
        <span className={styles.title}>{entryTitleOf(entry.title, compact && entry.kind === LogKind.TOOL)}</span>
      </div>
      {entry.body === "" ? <></> : <LogOutput entry={entry} compact={compact} />}
    </div>
  );
}
