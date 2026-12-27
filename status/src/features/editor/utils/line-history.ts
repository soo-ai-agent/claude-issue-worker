// 줄마다 「언제 누가 마지막으로 고쳤는지」를 맞춘다
import type { LineChange, LineHistoryRange } from "@/features/editor/types";
import { compareLines } from "@/features/editor/utils/line-diff";

// 줄 하나의 기록. 아직 올리지 않은 줄은 "editing", 기록이 없는 줄은 null 이다
export type LineStamp = LineChange | "editing" | null;

// 가장 오래된 커밋이 0, 가장 최근 커밋이 4 다. 클수록 짙게 칠한다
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

// 줄을 넣거나 빼도 남은 줄의 기록은 제 줄을 따라간다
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
