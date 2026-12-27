import type { LineRange } from "@/utils/line-range";

// 끝의 줄바꿈은 줄로 세지 않는다. 예: "a\nb\n" 은 두 줄이다
export function splitLines(text: string): string[] {
  const withoutLastLineEnd = text.endsWith("\n") ? text.slice(0, -1) : text;
  return withoutLastLineEnd.split("\n");
}

export function getLinesInRange(lines: string[], range: LineRange): string[] {
  return lines.slice(range.start - 1, range.end);
}

export function limitRange(range: LineRange, lineCount: number): LineRange {
  return { start: Math.min(range.start, lineCount), end: Math.min(range.end, lineCount) };
}
