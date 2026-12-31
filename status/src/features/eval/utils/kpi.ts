import {
  CRITERIA,
  ROUNDING_ERROR,
  getAverage,
  getCriterionScore,
} from "@/features/eval/utils/compare";
import { isRatio } from "@/features/eval/utils/eval";
import { makeTrendPoints } from "@/features/eval/utils/history";
import {
  type EvalPoint,
  type EvalSummary,
  type Kpi,
  KpiKey,
  MetricUnit,
  Signal,
} from "@/features/eval/types";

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
    getValue: (point) => point.allGatesPass,
  },
  {
    key: KpiKey.GATE_PASS_RATE,
    unit: MetricUnit.PERCENT,
    isHigherBetter: true,
    getValue: (point) => point.gatePassRate,
  },
  {
    key: KpiKey.CRITERION_SCORE,
    unit: MetricUnit.SCORE,
    isHigherBetter: true,
    getValue: (point) =>
      getAverage(CRITERIA.map((criterion) => getCriterionScore(point.criteria, criterion))),
  },
  {
    key: KpiKey.JUDGE_REPRO,
    unit: MetricUnit.PERCENT,
    isHigherBetter: true,
    getValue: (point) => point.judgeRepro,
  },
  {
    key: KpiKey.LATENCY,
    unit: MetricUnit.SECONDS,
    isHigherBetter: false,
    getValue: (point) => point.latencyP50,
  },
  {
    key: KpiKey.COST,
    unit: MetricUnit.USD,
    isHigherBetter: false,
    getValue: (point) => point.costUsd,
  },
];

export function makeKpis(
  candidate: EvalSummary,
  baseline: EvalSummary | null,
  history: EvalPoint[],
): Kpi[] {
  const points = makeTrendPoints(history, candidate);
  const canTellNoise = candidate.runs > 1 || history.length > 1;
  return KPI_SPECS.map((spec) => {
    const candidateValue = spec.getValue(candidate);
    const baselineValue = baseline === null ? null : spec.getValue(baseline);
    return {
      key: spec.key,
      candidate: candidateValue,
      baseline: baselineValue,
      unit: spec.unit,
      isHigherBetter: spec.isHigherBetter,
      trend: points.map((point) => spec.getValue(point)),
      signal: isRatio(spec.unit)
        ? getSignal(candidateValue, baselineValue, candidate.margin, canTellNoise)
        : null,
    };
  });
}

export function getSignal(
  candidate: number | null,
  baseline: number | null,
  margin: number,
  canTellNoise: boolean,
): Signal | null {
  if (candidate === null || baseline === null || !canTellNoise) {
    return null;
  }
  const isWithinMargin = Math.abs(candidate - baseline) <= margin + ROUNDING_ERROR;
  return isWithinMargin ? Signal.NOISE : Signal.SIGNAL;
}
