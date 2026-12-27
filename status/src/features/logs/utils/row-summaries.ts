import type { LogRow } from "@/features/logs/types/log-row";
import type { RowSummaryState } from "@/features/logs/types/row-summary";
import { getDoneText } from "@/features/logs/utils/did";
import { parseLog } from "@/features/logs/utils/logs";
import { makeLogSummary } from "@/features/logs/utils/summary";
import type { LogFile } from "@/types/log-file";

export interface LogTextRead {
  data: string | undefined;
  isError: boolean;
}

export type RowSummaries = Map<LogFile, RowSummaryState>;

function makeSummaryState(file: LogFile, read: LogTextRead): RowSummaryState {
  if (read.data === undefined) {
    return { status: read.isError ? "error" : "pending" };
  }
  const { header, lines } = parseLog(read.data);
  const role = header?.role ?? file.role;
  return {
    status: "success",
    summary: { ...makeLogSummary(role, lines), doneText: getDoneText(header, role, lines) },
  };
}

export function makeRowSummaries(files: LogFile[], reads: LogTextRead[]): RowSummaries {
  return new Map(
    files.map((file, index): [LogFile, RowSummaryState] => [
      file,
      makeSummaryState(file, reads[index]),
    ]),
  );
}

export function getSummaryState(summaries: RowSummaries, file: LogFile): RowSummaryState {
  return summaries.get(file) ?? { status: "unread" };
}

export function countUnreadFiles(rows: LogRow[], summaries: RowSummaries): number {
  const files = rows.flatMap((row) => row.files);
  return files.filter((file) => getSummaryState(summaries, file).status === "unread").length;
}

export function countCheckingRows(rows: LogRow[], summaries: RowSummaries): number {
  function isReadDone(file: LogFile): boolean {
    const state = getSummaryState(summaries, file);
    return state.status === "success" || state.status === "error";
  }

  return rows.filter((row) => row.target === null && !row.files.every(isReadDone)).length;
}
