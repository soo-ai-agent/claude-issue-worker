import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { getDoneText } from "@/features/logs/utils/did";
import { parseLog } from "@/features/logs/utils/logs";
import { makeLogSummary } from "@/features/logs/utils/summary";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import type { LogSummary } from "@/features/logs/types";
import type { LogFile } from "@/types/shared";

export interface LogSummaryCardView {
  summary: LogSummary;
  doneText: string;
}

export function useLogSummaryCard(file: LogFile): LogSummaryCardView | null {
  const textQuery = useQuery(logTextOptions(getLogFilePath(file, "log")));
  return useMemo((): LogSummaryCardView | null => {
    if (textQuery.data === undefined) {
      return null;
    }
    const { header, lines } = parseLog(textQuery.data);
    const role = header?.role ?? file.role;
    return { summary: makeLogSummary(role, lines), doneText: getDoneText(header, role, lines) };
  }, [textQuery.data, file.role]);
}
