import type { KpiKey } from "@/features/eval/types/kpi-key";
import type { MetricUnit } from "@/features/eval/types/metric-unit";
import type { Signal } from "@/features/eval/types/signal";

export interface Kpi {
  readonly key: KpiKey;
  readonly now: number | null;
  readonly before: number | null;
  readonly unit: MetricUnit;
  readonly higherIsBetter: boolean;
  readonly trend: readonly (number | null)[];
  readonly signal: Signal | null;
}
