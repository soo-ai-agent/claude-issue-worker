import type { LineChange } from "@/features/editor/types/line-change";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import { compareLines } from "@/features/editor/utils/line-diff";

export type LineStamp = LineChange | "editing" | null;

const TONE_MAX: number = 4;

export function makeChangeByLine(ranges: readonly LineHistoryRange[], lineCount: number): Map<number, LineChange> {
  const changeByLine: Map<number, LineChange> = new Map<number, LineChange>();
  for (const range of ranges) {
    const lastLine: number = Math.min(range.endLine, lineCount);
    for (let line: number = range.startLine; line <= lastLine; line += 1) {
      changeByLine.set(line, range.change);
    }
  }
  return changeByLine;
}

export function makeLineStamps(originalLines: readonly string[], changeByLine: Map<number, LineChange>, currentLines: readonly string[]): LineStamp[] {
  const stamps: LineStamp[] = [];
  let originalLine: number = 1;
  for (const line of compareLines(originalLines, currentLines)) {
    if (line.kind === "add") {
      stamps.push("editing");
      continue;
    }
    if (line.kind === "ctx") {
      stamps.push(changeByLine.get(originalLine) ?? null);
    }
    originalLine += 1;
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
  const newness: number = sortedTimes.indexOf(time) / (sortedTimes.length - 1);
  return Math.round(newness * TONE_MAX);
}

export function makeToneBySha(ranges: readonly LineHistoryRange[]): Map<string, number> {
  const times: Set<number> = new Set(ranges.map(getCommitTime));
  const sortedTimes: number[] = [...times].sort((left: number, right: number): number => left - right);
  const toneBySha: Map<string, number> = new Map<string, number>();
  for (const range of ranges) {
    toneBySha.set(range.change.sha, getTone(getCommitTime(range), sortedTimes));
  }
  return toneBySha;
}
