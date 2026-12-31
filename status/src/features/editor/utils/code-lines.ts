import type { LineRange } from "@/utils/line-range";

export function splitLines(text: string): string[] {
  const withoutLastLineEnd: string = text.endsWith("\n") ? text.slice(0, -1) : text;
  return withoutLastLineEnd.split("\n");
}

export function getLinesInRange(lines: readonly string[], range: LineRange): string[] {
  return lines.slice(range.start - 1, range.end);
}

export function limitRange(range: LineRange, lineCount: number): LineRange {
  return { start: Math.min(range.start, lineCount), end: Math.min(range.end, lineCount) };
}
