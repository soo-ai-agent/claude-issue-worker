import type { Kpi } from "@/features/eval/types/kpi";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { type ValueRange, type Point, RATIO_RANGE, getValueRange, makeLinePoints } from "@/features/eval/utils/chart";
import { makeDeltaText } from "@/features/eval/utils/eval";

export function getKpiTone(kpi: Kpi): "good" | "bad" | "same" {
  if (kpi.now === null || kpi.before === null || makeDeltaText(kpi.now, kpi.before, kpi.unit) === "±0") {
    return "same";
  }
  return (kpi.now > kpi.before) === kpi.higherIsBetter ? "good" : "bad";
}

export function makeSparkPoints(kpi: Kpi, width: number, height: number, inset: number): (Point | null)[] | null {
  if (kpi.trend.length < 2) {
    return null;
  }
  const isRatio: boolean = kpi.unit === MetricUnit.PERCENT || kpi.unit === MetricUnit.SCORE;
  const range: ValueRange = isRatio ? RATIO_RANGE : getValueRange(kpi.trend);
  const points: (Point | null)[] = makeLinePoints(kpi.trend, width, height, range, inset);
  const drawn: number = points.filter((point: Point | null): boolean => point !== null).length;
  return drawn < 2 ? null : points;
}
