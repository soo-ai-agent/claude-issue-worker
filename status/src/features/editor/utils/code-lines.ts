import type { LineRange } from "@/utils/line-range";

export function linesOfText(text: string): string[] {
  return text.replace(/\n$/, "").split("\n");
}

export function linesOfRange(lines: readonly string[], range: LineRange): string[] {
  return lines.slice(range.start - 1, range.end);
}

export function clampRange(range: LineRange, lineCount: number): LineRange {
  return { start: Math.min(range.start, lineCount), end: Math.min(range.end, lineCount) };
}
