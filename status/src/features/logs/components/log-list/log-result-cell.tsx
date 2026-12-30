import { NoValue } from "@/components/ui/no-value";
import styles from "@/features/logs/components/logs.module.css";
import { getRoleName } from "@/features/logs/utils/role-name";
import { getRunStatus } from "@/utils/run-status";
import listStyles from "./log-list.module.css";
import type { LogListItem, LogSummary, SummaryState } from "@/features/logs/types";

export function LogResultCell({ item }: { item: LogListItem }) {
  const { row, results } = item;
  if (results.length === 0) {
    const isFinished = row.run !== null && getRunStatus(row.run).isFinished;
    return <span className={styles.hint}>{isFinished ? "로그 없음" : "끝나면 올라와요"}</span>;
  }
  if (!row.isPeriodic) {
    return <SummaryStateText state={results[0].summaryState} showHandoff />;
  }
  return (
    <ul className={listStyles.periodicResults}>
      {results.map(({ file, summaryState }) => (
        <li key={file.role}>
          <span className={listStyles.periodicRole}>{getRoleName(file.role)}</span>{" "}
          <SummaryStateText state={summaryState} showHandoff={false} />
        </li>
      ))}
    </ul>
  );
}

function SummaryStateText({ state, showHandoff }: { state: SummaryState; showHandoff: boolean }) {
  if (state.status === "unread") {
    return <span className={styles.hint}>안 읽음</span>;
  }
  if (state.status === "pending") {
    return <span className={styles.hint}>읽는 중</span>;
  }
  if (state.status === "error") {
    return <NoValue />;
  }
  return <SummaryText summary={state.summary} showHandoff={showHandoff} />;
}

function SummaryText({ summary, showHandoff }: { summary: LogSummary; showHandoff: boolean }) {
  const { doneText, handoff, fromLog } = summary;
  if (doneText !== "") {
    return (
      <span className={listStyles.did}>
        <span className={listStyles.didText} title={doneText}>
          {doneText}
        </span>
        {showHandoff && handoff !== "" && !fromLog && (
          <span className={listStyles.handoff}>{handoff}</span>
        )}
      </span>
    );
  }
  if (handoff === "") {
    return <NoValue />;
  }
  const className = fromLog ? `data ${styles.resultCell}` : styles.resultCell;
  return (
    <span className={className} title={handoff}>
      {handoff}
    </span>
  );
}
