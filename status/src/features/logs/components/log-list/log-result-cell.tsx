import type { JSX } from "react";
import { NoValue } from "@/components/ui/no-value";
import styles from "@/features/logs/components/logs.module.css";
import { getRoleName } from "@/features/logs/utils/role-name";
import { getRunStatus } from "@/utils/run-status";
import listStyles from "./log-list.module.css";
import type { LogFileResult } from "@/features/logs/types/log-file-result";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogSummary } from "@/features/logs/types/log-summary";
import type { SummaryState } from "@/features/logs/types/summary-state";
import baseStyles from "@/components/ui/base.module.css";

export function LogResultCell({ item }: { item: LogListItem }): JSX.Element {
  const { row, results }: LogListItem = item;
  if (results.length === 0) {
    const isFinished: boolean = row.run !== null && getRunStatus(row.run).isFinished;
    return <span className={styles.hint}>{isFinished ? "로그 없음" : "끝나면 올라와요"}</span>;
  }
  if (!row.isPeriodic) {
    return <SummaryStateText state={results[0].summaryState} isHandoffShown />;
  }
  return (
    <ul className={listStyles.periodicResults}>
      {results.map(
        ({ file, summaryState }: LogFileResult): JSX.Element => (
          <li key={file.role}>
            <span className={listStyles.periodicRole}>{getRoleName(file.role)}</span> <SummaryStateText state={summaryState} isHandoffShown={false} />
          </li>
        ),
      )}
    </ul>
  );
}

function SummaryStateText({ state, isHandoffShown }: { state: SummaryState; isHandoffShown: boolean }): JSX.Element {
  if (state.status === "unread") {
    return <span className={styles.hint}>안 읽음</span>;
  }
  if (state.status === "pending") {
    return <span className={styles.hint}>읽는 중</span>;
  }
  if (state.status === "error") {
    return <NoValue />;
  }
  return <SummaryText summary={state.summary} isHandoffShown={isHandoffShown} />;
}

function SummaryText({ summary, isHandoffShown }: { summary: LogSummary; isHandoffShown: boolean }): JSX.Element {
  const { doneText, handoff, isLastLogLine }: LogSummary = summary;
  if (doneText !== "") {
    return (
      <span className={listStyles.did}>
        <span className={listStyles.didText} title={doneText}>
          {doneText}
        </span>
        {isHandoffShown && handoff !== "" && !isLastLogLine ? <span className={listStyles.handoff}>{handoff}</span> : <></>}
      </span>
    );
  }
  if (handoff === "") {
    return <NoValue />;
  }
  const className: string = isLastLogLine ? `${baseStyles.data} ${styles.resultCell}` : styles.resultCell;
  return (
    <span className={className} title={handoff}>
      {handoff}
    </span>
  );
}
