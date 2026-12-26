/** 두 결과를 같은 잣대로 놓은 막대 한 줄입니다. 채점기별 통과율과 채점 일관성에 씁니다. */
export interface RateRow {
  readonly name: string;
  readonly now: number | null;
  readonly before: number | null;
}
