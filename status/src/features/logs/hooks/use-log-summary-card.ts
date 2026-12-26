import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { didOfLog } from "@/features/logs/utils/did";
import { type ParsedLog, parseLog } from "@/features/logs/utils/logs";
import { summarizeLog } from "@/features/logs/utils/summary";
import type { LogSummary } from "@/features/logs/types/log-summary";
import { logPathOf } from "@/lib/github/logs";
import type { LogFile } from "@/types/log-file";

export interface LogSummaryCardView {
  readonly summary: LogSummary;
  readonly did: string;
}

export function useLogSummaryCard(file: LogFile): LogSummaryCardView | null {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(logPathOf(file, "log"));
  return useMemo((): LogSummaryCardView | null => {
    if (textQuery.data === undefined) {
      return null;
    }
    const { header, lines }: ParsedLog = parseLog(textQuery.data);
    const role: string = header?.role ?? file.role;
    return { summary: summarizeLog(role, lines), did: didOfLog(header, role, lines) };
  }, [textQuery.data, file.role]);
}
