/** 고른 줄의 범위입니다. 파일의 줄 번호이고 start 가 end 보다 크지 않아요. */
export interface LineRange {
  readonly start: number;
  readonly end: number;
}

/** 사람이 읽는 꼴입니다. "12번째 줄", "12~15번째 줄". */
export function rangeLabel(range: LineRange): string {
  return range.start === range.end ? `${range.start}번째 줄` : `${range.start}~${range.end}번째 줄`;
}

/** 주소의 lines 에 싣는 꼴입니다. 한 줄이면 "12", 여러 줄이면 "12-15". */
export function rangeParam(range: LineRange): string {
  return range.start === range.end ? `${range.start}` : `${range.start}-${range.end}`;
}

/** 주소의 lines 값을 읽습니다. 숫자가 아니거나 거꾸로면 null 이에요. */
export function parseRangeParam(value: string | null): LineRange | null {
  const match: RegExpExecArray | null = /^(\d+)(?:-(\d+))?$/.exec(value ?? "");
  if (match === null) {
    return null;
  }
  const range: LineRange = { start: Number(match[1]), end: Number(match[2] ?? match[1]) };
  return range.start >= 1 && range.start <= range.end ? range : null;
}
