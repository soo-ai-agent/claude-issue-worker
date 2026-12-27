import { LogOutput } from "@/features/workspace/components/log-output";
import { type LogEntry, LogKind } from "@/features/workspace/utils/full-log";
import { getEntryTitle } from "@/features/workspace/utils/log-output";
import styles from "./full-log-view.module.css";

export function LogEntryView({ entry, compact }: { entry: LogEntry; compact: boolean }) {
  if (entry.kind === LogKind.RESULT) {
    return <LogOutput entry={entry} compact={compact} />;
  }
  return (
    <div
      className={styles.entry}
      data-kind={entry.kind}
      data-error={entry.isError ? "true" : undefined}
    >
      <div className={styles.head}>
        <span className={styles.dot} aria-hidden="true">
          ⏺
        </span>
        <span className={styles.title}>
          {getEntryTitle(entry.title, compact && entry.kind === LogKind.TOOL)}
        </span>
      </div>
      {entry.body === "" ? null : <LogOutput entry={entry} compact={compact} />}
    </div>
  );
}
