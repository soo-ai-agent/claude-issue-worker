import { useMemo } from "react";

import { type LogEntry, readLogEntries } from "@/features/workspace/utils/full-log";
import { removeRunnerFolder } from "@/utils/runner-path";

export interface EntryRow {
  readonly id: number;
  readonly entry: LogEntry;
}

export interface LogBodyView {
  readonly rows: readonly EntryRow[];
  readonly hiddenCount: number;
}

const NO_ENTRIES: LogEntry[] = [];

export function useLogBody(text: string | null, limit: number | null): LogBodyView {
  const entries: LogEntry[] = useMemo((): LogEntry[] => (text === null ? NO_ENTRIES : readLogEntries(removeRunnerFolder(text))), [text]);
  const hiddenCount: number = limit === null ? 0 : Math.max(0, entries.length - limit);
  return {
    rows: entries.slice(hiddenCount).map((entry: LogEntry, index: number): EntryRow => ({ id: hiddenCount + index, entry: entry })),
    hiddenCount: hiddenCount,
  };
}
