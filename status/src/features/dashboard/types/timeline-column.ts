/** 타임라인 표 머리의 칸 하나입니다. left 는 표 왼쪽 끝에서의 백분율이에요. */
export interface TimelineColumn {
  readonly start: number;
  readonly text: string;
  readonly left: string;
}
