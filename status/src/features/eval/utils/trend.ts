import type { EvalPoint } from "@/features/eval/types/eval-point";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { TrendSeries } from "@/features/eval/types/trend-series";
import { CRITERIA, getPointCriterionScore } from "@/features/eval/utils/compare";
import { getCriterionLabel, makeValueText } from "@/features/eval/utils/eval";
import { getFullTimeText } from "@/utils/time";

export function makeTrendSeries(points: readonly EvalPoint[]): TrendSeries[] {
  const criteria: TrendSeries[] = CRITERIA
    .map((criterion: string): TrendSeries => ({
      key: criterion,
      label: getCriterionLabel(criterion),
      values: points.map((point: EvalPoint): number | null => getPointCriterionScore(point, criterion)),
    }))
    .filter((line: TrendSeries): boolean => line.values.some((value: number | null): boolean => value !== null));
  return [{ key: "overall", label: "종합 점수", values: points.map((point: EvalPoint): number | null => point.overall) }, ...criteria];
}

export function makeTrendColumnTitle(point: EvalPoint, series: readonly TrendSeries[], index: number): string {
  const lines: string[] = series.map((line: TrendSeries): string => `${line.label} ${makeValueText(line.values[index], MetricUnit.PERCENT)}`);
  return [`${point.sha.slice(0, 7)} · ${getFullTimeText(point.at)}`, ...lines].join("\n");
}
