import type { Kpi } from "@/features/eval/types/kpi";
import {
  type Point,
  RATIO_RANGE,
  getValueRange,
  makeLinePoints,
} from "@/features/eval/utils/chart";
import { isRatio, makeDeltaText } from "@/features/eval/utils/eval";

export function getKpiTone(kpi: Kpi): "good" | "bad" | "same" {
  if (
    kpi.now === null ||
    kpi.before === null ||
    makeDeltaText(kpi.now, kpi.before, kpi.unit) === "±0"
  ) {
    return "same";
  }
  return kpi.now > kpi.before === kpi.higherIsBetter ? "good" : "bad";
}

export function makeSparkPoints(
  kpi: Kpi,
  width: number,
  height: number,
  inset: number,
): (Point | null)[] | null {
  if (kpi.trend.length < 2) {
    return null;
  }
  const range = isRatio(kpi.unit) ? RATIO_RANGE : getValueRange(kpi.trend);
  const points = makeLinePoints(kpi.trend, width, height, range, inset);
  const drawn = points.filter((point) => point !== null).length;
  return drawn < 2 ? null : points;
}
