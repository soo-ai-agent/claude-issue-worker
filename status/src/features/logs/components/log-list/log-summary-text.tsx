import { NoValue } from "@/components/ui/no-value";
import type { RowSummaryState } from "@/features/logs/types/row-summary";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";

interface LogSummaryTextProps {
  state: RowSummaryState;
  withHandoff: boolean;
}

export function LogSummaryText({ state, withHandoff }: LogSummaryTextProps) {
  if (state.status === "unread") {
    return <span className={own.hint}>안 읽음</span>;
  }
  if (state.status === "pending") {
    return <span className={own.hint}>읽는 중</span>;
  }
  if (state.status === "error") {
    return <NoValue />;
  }
  const { doneText, handoff, fromLog } = state.summary;
  if (doneText !== "") {
    return (
      <span className={list.did}>
        <span className={list.didText} title={doneText}>
          {doneText}
        </span>
        {withHandoff && handoff !== "" && !fromLog ? (
          <span className={list.handoff}>{handoff}</span>
        ) : null}
      </span>
    );
  }
  if (handoff !== "") {
    return (
      <span className={`${fromLog ? "data " : ""}${own.resultCell}`} title={handoff}>
        {handoff}
      </span>
    );
  }
  return <NoValue />;
}
