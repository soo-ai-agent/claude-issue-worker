import type { JSX } from "react";

import { NoValue } from "@/components/ui/no-value";
import type { RowSummary, RowSummaryState } from "@/features/logs/types/row-summary";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";

interface LogSummaryTextProps {
  readonly state: RowSummaryState;
  readonly withHandoff: boolean;
}

export function LogSummaryText({ state, withHandoff }: LogSummaryTextProps): JSX.Element {
  if (state.status === "unread") {
    return <span className={own.hint}>안 읽음</span>;
  }
  if (state.status === "pending") {
    return <span className={own.hint}>읽는 중</span>;
  }
  if (state.status === "error") {
    return <NoValue />;
  }
  const { doneText, handoff, fromLog }: RowSummary = state.summary;
  if (doneText !== "") {
    return (
      <span className={list.did}>
        <span className={list.didText} title={doneText}>{doneText}</span>
        {withHandoff && handoff !== "" && !fromLog ? <span className={list.handoff}>{handoff}</span> : null}
      </span>
    );
  }
  if (handoff !== "") {
    return <span className={`${fromLog ? "data " : ""}${own.resultCell}`} title={handoff}>{handoff}</span>;
  }
  return <NoValue />;
}
