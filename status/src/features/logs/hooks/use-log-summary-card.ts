import { useMemo } from "react";

import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { getDoneText } from "@/features/logs/utils/did";
import { parseLog } from "@/features/logs/utils/logs";
import { makeLogSummary } from "@/features/logs/utils/summary";
import type { LogSummary } from "@/features/logs/types/log-summary";
import { getLogFilePath } from "@/lib/github/logs";
import type { LogFile } from "@/types/log-file";

export interface LogSummaryCardView {
  readonly summary: LogSummary;
  readonly doneText: string;
}

export function useLogSummaryCard(file: LogFile): LogSummaryCardView | null {
  const textQuery = useGetLogText(getLogFilePath(file, "log"));
  return useMemo((): LogSummaryCardView | null => {
    if (textQuery.data === undefined) {
      return null;
    }
    const { header, lines } = parseLog(textQuery.data);
    const role = header?.role ?? file.role;
    return { summary: makeLogSummary(role, lines), doneText: getDoneText(header, role, lines) };
  }, [textQuery.data, file.role]);
}
