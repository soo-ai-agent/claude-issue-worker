import type { JSX } from "react";

import { NoValue } from "@/components/ui/no-value";
import type { RowSummary } from "@/features/logs/types/row-summary";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";

interface LogSummaryTextProps {
  // undefined 면 읽는 중, null 이면 못 읽었어요
  readonly summary: RowSummary | null | undefined;
  // 한 일 뒤에 누구에게 넘겼는지도 보일지
  readonly withHandoff: boolean;
}

/**
 * 이 실행에서 한 일 한 문장과, 그 뒤에 누구에게 넘겼는지예요. 읽는 중이면 「읽는 중」, 둘 다 없으면 줄표예요.
 * 한 일을 모르는 로그는 넘긴 곳만 보여요. 주기 점검 줄은 넘긴 곳이 한 일과 같은 말이라 한 일만 보여요.
 */
export function LogSummaryText({ summary, withHandoff }: LogSummaryTextProps): JSX.Element {
  if (summary === undefined) {
    return <span className={own.hint}>읽는 중</span>;
  }
  if (summary === null || (!summary.did && !summary.handoff)) {
    return <NoValue />;
  }
  if (!summary.did) {
    // 전역 클래스 data(데이터 색)와 모듈 클래스를 함께 써요. 한 클래스로 합치면 CSS 순서가 달라져 색이 바뀔 수 있어 그대로 뒀어요
    return <span className={`${summary.fromLog ? "data " : ""}${own.resultCell}`} title={summary.handoff}>{summary.handoff}</span>;
  }
  return (
    <span className={list.did}>
      <span className={list.didText} title={summary.did}>{summary.did}</span>
      {withHandoff && summary.handoff && !summary.fromLog ? <span className={list.handoff}>{summary.handoff}</span> : null}
    </span>
  );
}
