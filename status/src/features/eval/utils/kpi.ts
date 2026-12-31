import { CRITERIA, ROUNDING_ERROR, getAverage, getCriterionScore } from "@/features/eval/utils/compare";
import { isRatio } from "@/features/eval/utils/eval";
import { makeTrendPoints } from "@/features/eval/utils/history";
import type { Criterion } from "@/features/eval/types/criterion";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { Kpi } from "@/features/eval/types/kpi";
import { KpiKey } from "@/features/eval/types/kpi-key";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { Signal } from "@/features/eval/types/signal";

interface KpiSpec {
  key: KpiKey;
  unit: MetricUnit;
  isHigherBetter: boolean;
  getValue: (point: EvalPoint) => number | null;
}

const KPI_SPECS: KpiSpec[] = [
  {
    key: KpiKey.ALL_GATES_PASS,
    unit: MetricUnit.PERCENT,
    isHigherBetter: true,
    getValue: (point: EvalPoint): number | null => point.allGatesPass,
  },
  {
    key: KpiKey.GATE_PASS_RATE,
    unit: MetricUnit.PERCENT,
    isHigherBetter: true,
    getValue: (point: EvalPoint): number | null => point.gatePassRate,
  },
  {
    key: KpiKey.CRITERION_SCORE,
    unit: MetricUnit.SCORE,
    isHigherBetter: true,
    getValue: (point: EvalPoint): number | null => getAverage(CRITERIA.map((criterion: Criterion): number | null => getCriterionScore(point.criteria, criterion))),
  },
  {
    key: KpiKey.JUDGE_REPRO,
    unit: MetricUnit.PERCENT,
    isHigherBetter: true,
    getValue: (point: EvalPoint): number | null => point.judgeRepro,
  },
  {
    key: KpiKey.LATENCY,
    unit: MetricUnit.SECONDS,
    isHigherBetter: false,
    getValue: (point: EvalPoint): number | null => point.latencyP50,
  },
  {
    key: KpiKey.COST,
    unit: MetricUnit.USD,
    isHigherBetter: false,
    getValue: (point: EvalPoint): number => point.costUsd,
  },
];

export function makeKpis(candidate: EvalSummary, baseline: EvalSummary | null, history: EvalPoint[]): Kpi[] {
  const points: EvalPoint[] = makeTrendPoints(history, candidate);
  const canTellNoise: boolean = candidate.runs > 1 || history.length > 1;
  return KPI_SPECS.map((spec: KpiSpec) => {
    const candidateValue: number | null = spec.getValue(candidate);
    const baselineValue: number | null = baseline === null ? null : spec.getValue(baseline);
    return {
      key: spec.key,
      candidate: candidateValue,
      baseline: baselineValue,
      unit: spec.unit,
      isHigherBetter: spec.isHigherBetter,
      trend: points.map((point: EvalPoint): number | null => spec.getValue(point)),
      signal: isRatio(spec.unit) ? getSignal(candidateValue, baselineValue, candidate.margin, canTellNoise) : null,
    };
  });
}

export function getSignal(candidate: number | null, baseline: number | null, margin: number, canTellNoise: boolean): Signal | null {
  if (candidate === null || baseline === null || !canTellNoise) {
    return null;
  }
  const isWithinMargin: boolean = Math.abs(candidate - baseline) <= margin + ROUNDING_ERROR;
  return isWithinMargin ? Signal.NOISE : Signal.SIGNAL;
}
