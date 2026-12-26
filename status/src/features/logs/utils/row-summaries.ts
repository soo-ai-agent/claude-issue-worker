import type { RowSummary } from "@/features/logs/types/row-summary";
import { getDoneText } from "@/features/logs/utils/did";
import { type ParsedLog, parseLog } from "@/features/logs/utils/logs";
import { makeLogSummary } from "@/features/logs/utils/summary";

export interface LogTextRead {
  readonly path: string;
  readonly role: string;
  readonly text: string | undefined;
  readonly isError: boolean;
}

export type RowSummaries = ReadonlyMap<string, RowSummary | null | undefined>;

export function makeRowSummaries(reads: readonly LogTextRead[]): RowSummaries {
  return new Map(reads.map((read: LogTextRead): [string, RowSummary | null | undefined] => {
    if (read.text === undefined) {
      return [read.path, read.isError ? null : undefined];
    }
    const { header, lines }: ParsedLog = parseLog(read.text);
    const role: string = header?.role ?? read.role;
    return [read.path, { ...makeLogSummary(role, lines), doneText: getDoneText(header, role, lines) }];
  }));
}
