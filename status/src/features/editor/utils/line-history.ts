import type { LineChange, LineHistoryRange } from "@/features/editor/types";
import { compareLines } from "@/features/editor/utils/line-diff";

export type LineStamp = LineChange | "editing" | null;

const TONE_MAX = 4;

// 줄 번호를 열쇠로 쓰는 배열이다. 0번은 비어 있다
export function makeChangesByLine(
  ranges: LineHistoryRange[],
  lineCount: number,
): (LineChange | undefined)[] {
  const changes: (LineChange | undefined)[] = [];
  for (const range of ranges) {
    const lastLine = Math.min(range.endLine, lineCount);
    for (let line = range.startLine; line <= lastLine; line += 1) {
      changes[line] = range.change;
    }
  }
  return changes;
}

export function makeLineStamps(
  originalLines: string[],
  changes: (LineChange | undefined)[],
  currentLines: string[],
): LineStamp[] {
  const stamps: LineStamp[] = [];
  let originalLine = 1;
  for (const line of compareLines(originalLines, currentLines)) {
    if (line.kind === "add") {
      stamps.push("editing");
      continue;
    }
    if (line.kind === "ctx") {
      stamps.push(changes[originalLine] ?? null);
    }
    originalLine += 1;
  }
  return stamps;
}

function getCommitTime(range: LineHistoryRange): number {
  return Date.parse(range.change.committedAt);
}

function getTone(time: number, sortedTimes: number[]): number {
  if (sortedTimes.length === 1) {
    return TONE_MAX;
  }
  const newness = sortedTimes.indexOf(time) / (sortedTimes.length - 1);
  return Math.round(newness * TONE_MAX);
}

export function makeToneBySha(ranges: LineHistoryRange[]): Map<string, number> {
  const times = new Set(ranges.map(getCommitTime));
  const sortedTimes = [...times].sort((left, right) => left - right);
  const toneBySha = new Map<string, number>();
  for (const range of ranges) {
    toneBySha.set(range.change.sha, getTone(getCommitTime(range), sortedTimes));
  }
  return toneBySha;
}
