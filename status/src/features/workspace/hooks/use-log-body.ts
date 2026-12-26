import { useMemo } from "react";

import { type LogEntry, logEntries } from "@/features/workspace/utils/full-log";
import { shortenRunnerPath } from "@/utils/runner-path";

export interface LogRow {
  readonly id: number;
  readonly entry: LogEntry;
}

export interface LogBodyView {
  readonly rows: readonly LogRow[];
  readonly hiddenCount: number;
}

const NO_ENTRIES: LogEntry[] = [];

export function useLogBody(text: string | null, limit: number | null): LogBodyView {
  const entries: LogEntry[] = useMemo((): LogEntry[] => (text === null ? NO_ENTRIES : logEntries(shortenRunnerPath(text))), [text]);
  const hiddenCount: number = limit === null ? 0 : Math.max(0, entries.length - limit);
  return {
    rows: entries.slice(hiddenCount).map((entry: LogEntry, index: number): LogRow => ({ id: hiddenCount + index, entry: entry })),
    hiddenCount: hiddenCount,
  };
}
