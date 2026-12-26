import type { LineChange } from "@/features/editor/types/line-change";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import { opsOf } from "@/features/editor/utils/line-diff";

/** 편집 칸의 한 줄에 붙일 표시입니다. 올라가 있는 줄이면 그 줄을 고친 커밋, 아직 올리지 않은 줄이면 "editing", 기록이 없으면 null 이에요. */
export type LineStamp = LineChange | "editing" | null;

// 오래된 것(0)부터 최근 것(TONE_MAX)까지 바탕색을 나누는 단계
export const TONE_MAX: number = 4;

/**
 * 올라가 있는 글의 줄 번호(1부터)로 그 줄을 고친 커밋을 찾는 표입니다. 0번 칸은 비어 있어요.
 * 응답이 글에 없는 줄까지 가리켜도(아주 큰 끝 줄) 글의 줄 수까지만 채워요.
 *
 * @param ranges - 줄 구간마다 고친 커밋.
 * @param lineCount - 올라가 있는 글의 줄 수.
 */
export function changesByLine(ranges: readonly LineHistoryRange[], lineCount: number): (LineChange | undefined)[] {
  const changes: (LineChange | undefined)[] = [];
  for (const range of ranges) {
    for (let line: number = range.startLine; line <= Math.min(range.endLine, lineCount); line += 1) {
      changes[line] = range.change;
    }
  }
  return changes;
}

/**
 * 편집 칸의 줄마다 붙일 표시를 만듭니다. 올라가 있는 글과 견주어 그대로인 줄에만 그 줄의 기록을 붙이고,
 * 새로 넣거나 바꾼 줄은 "editing" 으로 둬요. 줄을 넣고 빼서 번호가 밀려도 기록은 제 줄을 따라가요.
 * ponytail: 더하고 뺀 줄이 line-diff 의 한도(MAX_EDITS, 2000줄)를 넘으면 처음 고친 줄과 마지막 고친 줄 사이가 모두 "editing" 이 된다.
 * 한도 가까이 고친 5000줄 파일에서는 한 번 견주는 데 30ms 쯤 걸린다(글자마다).
 *
 * @param originalLines - 올라가 있는 글의 줄들.
 * @param changes - changesByLine 이 만든 표.
 * @param currentLines - 편집 칸의 줄들.
 */
export function lineStampsOf(originalLines: readonly string[], changes: readonly (LineChange | undefined)[], currentLines: readonly string[]): LineStamp[] {
  const stamps: LineStamp[] = [];
  let originalLine: number = 1;
  for (const op of opsOf(originalLines, currentLines)) {
    if (op.kind !== "del") {
      // 파일 끝의 빈 줄처럼 올라가 있는 글에 기록이 없는 줄은 null
      stamps.push(op.kind === "add" ? "editing" : changes[originalLine] ?? null);
    }
    originalLine += op.kind === "add" ? 0 : 1;
  }
  return stamps;
}

/**
 * 커밋마다 바탕색 단계를 정합니다. 이 파일에 나온 커밋을 날짜 순으로 세워 가장 오래된 것이 0, 가장 최근 것이 TONE_MAX 예요.
 * 커밋이 하나뿐이면 가장 최근 단계예요.
 */
export function tonesOf(ranges: readonly LineHistoryRange[]): Map<string, number> {
  const times: number[] = [...new Set(ranges.map((range: LineHistoryRange): number => Date.parse(range.change.committedAt)))].sort((a: number, b: number): number => a - b);
  return new Map(ranges.map((range: LineHistoryRange): [string, number] => [
    range.change.sha,
    times.length === 1 ? TONE_MAX : Math.round(times.indexOf(Date.parse(range.change.committedAt)) / (times.length - 1) * TONE_MAX),
  ]));
}

const twoDigits = (value: number): string => String(value).padStart(2, "0");

/** 줄 번호 옆에 적는 짧은 날짜입니다. 줄마다 너비가 같게 "2026.03.07" 꼴로 써요. */
export function stampDayText(time: string): string {
  const date: Date = new Date(time);
  return `${date.getFullYear()}.${twoDigits(date.getMonth() + 1)}.${twoDigits(date.getDate())}`;
}
