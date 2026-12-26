import type { LogRow } from "@/features/logs/types/log-row";
import type { RowSummaryState } from "@/features/logs/types/row-summary";
import { getDoneText } from "@/features/logs/utils/did";
import { type ParsedLog, parseLog } from "@/features/logs/utils/logs";
import { makeLogSummary } from "@/features/logs/utils/summary";
import type { LogFile } from "@/types/log-file";

export interface LogTextRead {
  readonly data: string | undefined;
  readonly isError: boolean;
}

export type RowSummaries = ReadonlyMap<LogFile, RowSummaryState>;

function makeSummaryState(file: LogFile, read: LogTextRead): RowSummaryState {
  if (read.data === undefined) {
    return { status: read.isError ? "error" : "pending" };
  }
  const { header, lines }: ParsedLog = parseLog(read.data);
  const role: string = header?.role ?? file.role;
  return { status: "success", summary: { ...makeLogSummary(role, lines), doneText: getDoneText(header, role, lines) } };
}

export function makeRowSummaries(files: readonly LogFile[], reads: readonly LogTextRead[]): RowSummaries {
  return new Map(files.map((file: LogFile, index: number): [LogFile, RowSummaryState] => [file, makeSummaryState(file, reads[index])]));
}

export function getSummaryState(summaries: RowSummaries, file: LogFile): RowSummaryState {
  return summaries.get(file) ?? { status: "unread" };
}

export function countUnreadFiles(rows: readonly LogRow[], summaries: RowSummaries): number {
  const files: LogFile[] = rows.flatMap((row: LogRow): readonly LogFile[] => row.files);
  return files.filter((file: LogFile): boolean => getSummaryState(summaries, file).status === "unread").length;
}

export function countCheckingRows(rows: readonly LogRow[], summaries: RowSummaries): number {
  function isReadDone(file: LogFile): boolean {
    const state: RowSummaryState = getSummaryState(summaries, file);
    return state.status === "success" || state.status === "error";
  }

  return rows.filter((row: LogRow): boolean => row.target === null && !row.files.every(isReadDone)).length;
}
