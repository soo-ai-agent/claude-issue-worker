import type { LineChange } from "@/features/editor/types/line-change";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import { compareLines } from "@/features/editor/utils/line-diff";

export type LineStamp = LineChange | "editing" | null;

const TONE_MAX: number = 4;

export function makeChangesByLine(ranges: readonly LineHistoryRange[], lineCount: number): (LineChange | undefined)[] {
  const changes: (LineChange | undefined)[] = [];
  for (const range of ranges) {
    for (let line: number = range.startLine; line <= Math.min(range.endLine, lineCount); line += 1) {
      changes[line] = range.change;
    }
  }
  return changes;
}

export function makeLineStamps(originalLines: readonly string[], changes: readonly (LineChange | undefined)[], currentLines: readonly string[]): LineStamp[] {
  const stamps: LineStamp[] = [];
  let originalLine: number = 1;
  for (const line of compareLines(originalLines, currentLines)) {
    if (line.kind === "add") {
      stamps.push("editing");
    }
    if (line.kind === "ctx") {
      stamps.push(changes[originalLine] ?? null);
    }
    if (line.kind !== "add") {
      originalLine += 1;
    }
  }
  return stamps;
}

function getCommitTime(range: LineHistoryRange): number {
  return Date.parse(range.change.committedAt);
}

function getTone(time: number, sortedTimes: readonly number[]): number {
  if (sortedTimes.length === 1) {
    return TONE_MAX;
  }
  return Math.round(sortedTimes.indexOf(time) / (sortedTimes.length - 1) * TONE_MAX);
}

export function makeToneBySha(ranges: readonly LineHistoryRange[]): Map<string, number> {
  const times: Set<number> = new Set(ranges.map(getCommitTime));
  const sortedTimes: number[] = [...times].sort((left: number, right: number): number => left - right);
  return new Map(ranges.map((range: LineHistoryRange): [string, number] => [range.change.sha, getTone(getCommitTime(range), sortedTimes)]));
}

function formatTwoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatStampDay(time: string): string {
  const date: Date = new Date(time);
  return `${date.getFullYear()}.${formatTwoDigits(date.getMonth() + 1)}.${formatTwoDigits(date.getDate())}`;
}
