export interface LineRange {
  readonly start: number;
  readonly end: number;
}

export function getRangeLabel(range: LineRange): string {
  return range.start === range.end ? `${range.start}번째 줄` : `${range.start}~${range.end}번째 줄`;
}

export function getRangeParam(range: LineRange): string {
  return range.start === range.end ? `${range.start}` : `${range.start}-${range.end}`;
}

export function parseRangeParam(value: string | null): LineRange | null {
  const match: RegExpExecArray | null = /^(\d+)(?:-(\d+))?$/.exec(value ?? "");
  if (match === null) {
    return null;
  }
  const range: LineRange = { start: Number(match[1]), end: Number(match[2] ?? match[1]) };
  const isValid: boolean = range.start >= 1 && range.start <= range.end;
  return isValid ? range : null;
}
