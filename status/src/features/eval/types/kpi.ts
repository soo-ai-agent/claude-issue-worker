import type { KpiKey } from "@/features/eval/types/kpi-key";
import type { MetricUnit } from "@/features/eval/types/metric-unit";
import type { Signal } from "@/features/eval/types/signal";

export interface Kpi {
  key: KpiKey;
  candidate: number | null;
  baseline: number | null;
  unit: MetricUnit;
  isHigherBetter: boolean;
  trend: (number | null)[];
  signal: Signal | null;
}
