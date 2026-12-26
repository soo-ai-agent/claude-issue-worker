import type { JSX } from "react";

import type { LogFileResult } from "@/features/logs/types/log-file-result";
import own from "@/features/logs/components/logs.module.css";
import { LogSummaryText } from "./log-summary-text";

export function LogFileResultText({ result, withHandoff }: { result: LogFileResult; withHandoff: boolean }): JSX.Element {
  return result.isSummaryTarget
    ? <LogSummaryText summary={result.summary} withHandoff={withHandoff} />
    : <span className={own.hint}>안 읽음</span>;
}
