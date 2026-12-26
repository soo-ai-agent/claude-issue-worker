import type { JSX } from "react";

import type { LogFileResult } from "@/features/logs/types/log-file-result";
import own from "@/features/logs/components/logs.module.css";
import { LogSummaryText } from "./log-summary-text";

/** 로그 하나의 한 일입니다. 요약 대상이 아닌 로그는 「안 읽음」이에요. 줄표면 결과가 없다는 뜻으로 읽혀요. */
export function LogFileResultText({ result, withHandoff }: { result: LogFileResult; withHandoff: boolean }): JSX.Element {
  return result.isSummaryTarget
    ? <LogSummaryText summary={result.summary} withHandoff={withHandoff} />
    : <span className={own.hint}>안 읽음</span>;
}
