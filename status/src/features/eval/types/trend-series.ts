export interface TrendSeries {
  readonly key: string;
  readonly label: string;
  readonly values: readonly (number | null)[];
}
