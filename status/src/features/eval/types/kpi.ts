import type { KpiKey } from "@/features/eval/types/kpi-key";
import type { MetricUnit } from "@/features/eval/types/metric-unit";
import type { Signal } from "@/features/eval/types/signal";

export interface Kpi {
  key: KpiKey;
  now: number | null;
  before: number | null;
  unit: MetricUnit;
  higherIsBetter: boolean;
  trend: (number | null)[];
  signal: Signal | null;
}
