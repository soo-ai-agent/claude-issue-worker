import type { Kpi } from "@/features/eval/types/kpi";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { type Domain, type Point, RATIO_DOMAIN, domainOf, linePoints } from "@/features/eval/utils/chart";
import { deltaText } from "@/features/eval/utils/eval";

/** 지표가 기준보다 좋아졌는지입니다. 좋아진 쪽은 지표마다 달라요. 실행 시간과 비용은 줄어야 좋아요. */
export function kpiToneOf(kpi: Kpi): "good" | "bad" | "same" {
  if (kpi.now === null || kpi.before === null || deltaText(kpi.now, kpi.before, kpi.unit) === "±0") {
    return "same";
  }
  return (kpi.now > kpi.before) === kpi.higherIsBetter ? "good" : "bad";
}

/**
 * 지표의 추이를 작은 선으로 그릴 점들입니다.
 * 회차가 둘보다 적거나, 값이 있는 점이 둘보다 적으면 선 없이 점 하나만 남아 읽을 수 없어 null 이에요.
 */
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
