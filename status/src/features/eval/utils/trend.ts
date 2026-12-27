import type { EvalPoint } from "@/features/eval/types/eval-point";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { TrendSeries } from "@/features/eval/types/trend-series";
import {
  type Point,
  RATIO_RANGE,
  makeLinePath,
  makeLinePoints,
  spreadLabels,
} from "@/features/eval/utils/chart";
import { CRITERIA, getCriterionScore } from "@/features/eval/utils/compare";
import { getCriterionLabel, makeValueText } from "@/features/eval/utils/eval";
import { getFullTimeText } from "@/utils/time";

export const TREND_HEIGHT = 200;
export const TREND_PLOT_WIDTH = 400;
export const TREND_INSET = 10;
const LABEL_GAP = 18;
const MAX_LABELED_POINTS = 5;

export interface TrendLine extends TrendSeries {
  path: string;
  end: Point | null;
  labelY: number;
}

export function makeTrendSeries(points: EvalPoint[]): TrendSeries[] {
  const criteria = CRITERIA.map((criterion): TrendSeries => ({
    key: criterion,
    label: getCriterionLabel(criterion),
    values: points.map((point) => getCriterionScore(point.criteria, criterion)),
  })).filter((line) => line.values.some((value) => value !== null));
  return [
    { key: "overall", label: "종합 점수", values: points.map((point) => point.overall) },
    ...criteria,
  ];
}

export function makeTrendColumnTitle(
  point: EvalPoint,
  series: TrendSeries[],
  index: number,
): string {
  const lines = series.map(
    (line) => `${line.label} ${makeValueText(line.values[index], MetricUnit.PERCENT)}`,
  );
  return [`${point.sha.slice(0, 7)} · ${getFullTimeText(point.at)}`, ...lines].join("\n");
}

export function makeTrendLines(series: TrendSeries[]): TrendLine[] {
  const linePoints = series.map((line) =>
    makeLinePoints(line.values, TREND_PLOT_WIDTH, TREND_HEIGHT, RATIO_RANGE, TREND_INSET),
  );
  const ends = linePoints.map((points) => points[points.length - 1]);
  const labelYs = spreadLabels(
    ends.map((end) => end?.y ?? TREND_HEIGHT),
    LABEL_GAP,
  );
  return series.map((line, index): TrendLine => ({
    ...line,
    path: makeLinePath(linePoints[index]),
    end: ends[index],
    labelY: labelYs[index],
  }));
}

export function getTrendY(value: number): number {
  return TREND_INSET + (1 - value) * (TREND_HEIGHT - TREND_INSET * 2);
}

export function getTrendXs(count: number): number[] {
  const gap = (TREND_PLOT_WIDTH - TREND_INSET * 2) / (count - 1);
  return Array.from({ length: count }, (_point, index) => TREND_INSET + gap * index);
}

export function isLabeledPoint(index: number, count: number): boolean {
  return count <= MAX_LABELED_POINTS || index === 0 || index === count - 1;
}

export function getPointLabelAnchor(index: number, count: number): "start" | "middle" | "end" {
  if (index === 0) {
    return "start";
  }
  return index === count - 1 ? "end" : "middle";
}
