/** 추이 차트의 선 하나입니다. values 는 회차마다의 값이에요. */
export interface TrendSeries {
  readonly key: string;
  readonly label: string;
  readonly values: readonly (number | null)[];
}
