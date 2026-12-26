import type { LineRange } from "@/utils/line-range";

/** 파일 원문을 줄마다 나눕니다. 맨 끝의 줄바꿈 뒤에 오는 빈 줄은 세지 않아요. */
export function linesOfText(text: string): string[] {
  return text.replace(/\n$/, "").split("\n");
}

/** 줄 범위의 코드만 고릅니다. 줄 번호는 1부터 세고 끝 줄을 포함해요. */
export function linesOfRange(lines: readonly string[], range: LineRange): string[] {
  return lines.slice(range.start - 1, range.end);
}

/** 고른 범위를 파일의 줄 수 안으로 줄입니다. */
export function clampRange(range: LineRange, lineCount: number): LineRange {
  return { start: Math.min(range.start, lineCount), end: Math.min(range.end, lineCount) };
}
