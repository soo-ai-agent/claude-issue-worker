import type { JSX } from "react";

import { NoValue } from "@/components/ui/no-value";
import type { RowSummary } from "@/features/logs/types/row-summary";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";

interface LogSummaryTextProps {
  readonly summary: RowSummary | null | undefined;
  readonly withHandoff: boolean;
}

export function LogSummaryText({ summary, withHandoff }: LogSummaryTextProps): JSX.Element {
  if (summary === undefined) {
    return <span className={own.hint}>읽는 중</span>;
  }
  if (summary === null || (!summary.doneText && !summary.handoff)) {
    return <NoValue />;
  }
  if (!summary.doneText) {
    return <span className={`${summary.fromLog ? "data " : ""}${own.resultCell}`} title={summary.handoff}>{summary.handoff}</span>;
  }
  return (
    <span className={list.did}>
      <span className={list.didText} title={summary.doneText}>{summary.doneText}</span>
      {withHandoff && summary.handoff && !summary.fromLog ? <span className={list.handoff}>{summary.handoff}</span> : null}
    </span>
  );
}
