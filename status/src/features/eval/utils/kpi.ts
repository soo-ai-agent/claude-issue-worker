import { makeTrend } from "@/features/eval/utils/chart";
import { ROUNDING_ERROR } from "@/features/eval/utils/compare";
import { isRatio, makeDelta, makeValueText } from "@/features/eval/utils/eval";
import { makeTrendPoints } from "@/features/eval/utils/history";
import { KpiKey, MetricUnit, Signal } from "@/features/eval/types";
import type { EvalPoint, EvalScores, EvalSummary, Kpi, ScorePair } from "@/features/eval/types";

type KpiSpec = Pick<Kpi, "key" | "unit" | "isHigherBetter">;

const KPI_SPECS: KpiSpec[] = [
  { key: KpiKey.ALL_GATES_PASS, unit: MetricUnit.PERCENT, isHigherBetter: true },
  { key: KpiKey.GATE_PASS_RATE, unit: MetricUnit.PERCENT, isHigherBetter: true },
  { key: KpiKey.CRITERION_SCORE, unit: MetricUnit.SCORE, isHigherBetter: true },
  { key: KpiKey.JUDGE_REPRO, unit: MetricUnit.PERCENT, isHigherBetter: true },
  { key: KpiKey.LATENCY, unit: MetricUnit.SECONDS, isHigherBetter: false },
  { key: KpiKey.COST, unit: MetricUnit.USD, isHigherBetter: false },
];

export function makeKpis(candidate: EvalSummary, baseline: EvalScores, history: EvalPoint[]): Kpi[] {
  const points: EvalPoint[] = makeTrendPoints(history, candidate);
  const canTellNoise: boolean = candidate.runs > 1 || history.length > 1;
  return KPI_SPECS.map(({ key, unit, isHigherBetter }: KpiSpec): Kpi => {
    const values: ScorePair = { candidate: candidate.metrics[key], baseline: baseline.metrics[key] };
    return {
      key,
      unit,
      isHigherBetter,
      valueText: makeValueText(values.candidate, unit),
      delta: makeDelta(values, unit),
      trend: makeTrend(points, (point: EvalPoint): number | undefined => point.metrics[key]),
      signal: canTellNoise && isRatio(unit) ? getSignal(values, candidate.margin) : Signal.UNKNOWN,
    };
  });
}

export function getSignal({ candidate, baseline }: ScorePair, margin: number): Signal {
  if (candidate === undefined || baseline === undefined) {
    return Signal.UNKNOWN;
  }
  const isWithinMargin: boolean = Math.abs(candidate - baseline) <= margin + ROUNDING_ERROR;
  return isWithinMargin ? Signal.NOISE : Signal.SIGNAL;
}
