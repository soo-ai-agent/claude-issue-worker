// 파일에서 고른 줄의 범위. 주소에는 7 또는 3-9 처럼 적는다
export interface LineRange {
  start: number;
  end: number;
}

export function getRangeLabel(range: LineRange): string {
  if (range.start === range.end) {
    return `${range.start}번째 줄`;
  }
  return `${range.start}~${range.end}번째 줄`;
}

export function getRangeParam(range: LineRange): string {
  if (range.start === range.end) {
    return `${range.start}`;
  }
  return `${range.start}-${range.end}`;
}

// 예: "7", "3-9"
const RANGE_PARAM = /^(\d+)(?:-(\d+))?$/;

export function parseRangeParam(value: string | null): LineRange | null {
  const match = RANGE_PARAM.exec(value ?? "");
  if (match === null) {
    return null;
  }
  const start = Number(match[1]);
  const end = Number(match[2] ?? match[1]);
  if (start < 1 || start > end) {
    return null;
  }
  return { start, end };
}
