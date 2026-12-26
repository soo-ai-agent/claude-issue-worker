import type { Kpi } from "@/features/eval/types/kpi";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { type Domain, type Point, RATIO_DOMAIN, domainOf, linePoints } from "@/features/eval/utils/chart";
import { deltaText } from "@/features/eval/utils/eval";

export function kpiToneOf(kpi: Kpi): "good" | "bad" | "same" {
  if (kpi.now === null || kpi.before === null || deltaText(kpi.now, kpi.before, kpi.unit) === "±0") {
    return "same";
  }
  return (kpi.now > kpi.before) === kpi.higherIsBetter ? "good" : "bad";
}

export function sparkPointsOf(kpi: Kpi, width: number, height: number, inset: number): (Point | null)[] | null {
  if (kpi.trend.length < 2) {
    return null;
  }
  const isRatio: boolean = kpi.unit === MetricUnit.PERCENT || kpi.unit === MetricUnit.SCORE;
  const domain: Domain = isRatio ? RATIO_DOMAIN : domainOf(kpi.trend);
  const points: (Point | null)[] = linePoints(kpi.trend, width, height, domain, inset);
  const drawn: number = points.filter((point: Point | null): boolean => point !== null).length;
  return drawn < 2 ? null : points;
}
