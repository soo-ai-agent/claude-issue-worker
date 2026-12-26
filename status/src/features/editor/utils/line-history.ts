import type { LineChange } from "@/features/editor/types/line-change";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import { opsOf } from "@/features/editor/utils/line-diff";

export type LineStamp = LineChange | "editing" | null;

export const TONE_MAX: number = 4;

export function changesByLine(ranges: readonly LineHistoryRange[], lineCount: number): (LineChange | undefined)[] {
  const changes: (LineChange | undefined)[] = [];
  for (const range of ranges) {
    for (let line: number = range.startLine; line <= Math.min(range.endLine, lineCount); line += 1) {
      changes[line] = range.change;
    }
  }
  return changes;
}

export function lineStampsOf(originalLines: readonly string[], changes: readonly (LineChange | undefined)[], currentLines: readonly string[]): LineStamp[] {
  const stamps: LineStamp[] = [];
  let originalLine: number = 1;
  for (const op of opsOf(originalLines, currentLines)) {
    if (op.kind !== "del") {
      stamps.push(op.kind === "add" ? "editing" : changes[originalLine] ?? null);
    }
    originalLine += op.kind === "add" ? 0 : 1;
  }
  return stamps;
}

export function tonesOf(ranges: readonly LineHistoryRange[]): Map<string, number> {
  const times: number[] = [...new Set(ranges.map((range: LineHistoryRange): number => Date.parse(range.change.committedAt)))].sort((a: number, b: number): number => a - b);
  return new Map(ranges.map((range: LineHistoryRange): [string, number] => [
    range.change.sha,
    times.length === 1 ? TONE_MAX : Math.round(times.indexOf(Date.parse(range.change.committedAt)) / (times.length - 1) * TONE_MAX),
  ]));
}

const twoDigits = (value: number): string => String(value).padStart(2, "0");

export function stampDayText(time: string): string {
  const date: Date = new Date(time);
  return `${date.getFullYear()}.${twoDigits(date.getMonth() + 1)}.${twoDigits(date.getDate())}`;
}
