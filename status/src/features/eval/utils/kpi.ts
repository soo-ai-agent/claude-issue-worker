// 요약 탭의 숫자 카드에 넣을 지표를 만든다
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
  higherIsBetter: boolean;
  getValue: (point: EvalPoint) => number | null;
}

const KPI_SPECS: KpiSpec[] = [
  {
    key: KpiKey.ALL_GATES_PASS,
    unit: MetricUnit.PERCENT,
    higherIsBetter: true,
    getValue: (point) => point.allGatesPass,
  },
  {
    key: KpiKey.GATE_PASS_RATE,
    unit: MetricUnit.PERCENT,
    higherIsBetter: true,
    getValue: (point) => point.gatePassRate,
  },
  {
    key: KpiKey.AXIS_SCORE,
    unit: MetricUnit.SCORE,
    higherIsBetter: true,
    getValue: (point) =>
      getAverage(CRITERIA.map((criterion) => getCriterionScore(point.criteria, criterion))),
  },
  {
    key: KpiKey.JUDGE_REPRO,
    unit: MetricUnit.PERCENT,
    higherIsBetter: true,
    getValue: (point) => point.judgeRepro,
  },
  {
    key: KpiKey.LATENCY,
    unit: MetricUnit.SECONDS,
    higherIsBetter: false,
    getValue: (point) => point.latencyP50,
  },
  {
    key: KpiKey.COST,
    unit: MetricUnit.USD,
    higherIsBetter: false,
    getValue: (point) => point.costUsd,
  },
];

export function makeKpis(
  now: EvalSummary,
  before: EvalSummary | null,
  history: EvalPoint[],
): Kpi[] {
  const points = makeTrendPoints(history, now);
  // 한 번만 돌렸고 견줄 기록도 없으면 차이가 우연인지 알 수 없다
  const canTellNoise = now.runs > 1 || history.length > 1;
  return KPI_SPECS.map((spec) => {
    const nowValue = spec.getValue(now);
    const beforeValue = before === null ? null : spec.getValue(before);
    return {
      key: spec.key,
      now: nowValue,
      before: beforeValue,
      unit: spec.unit,
      higherIsBetter: spec.higherIsBetter,
      trend: points.map((point) => spec.getValue(point)),
      signal: isRatio(spec.unit)
        ? getSignal(nowValue, beforeValue, now.margin, canTellNoise)
        : null,
    };
  });
}

// 차이가 여유(margin) 안이면 우연히 흔들린 것으로, 넘으면 정말 달라진 것으로 본다
export function getSignal(
  now: number | null,
  before: number | null,
  margin: number,
  canTellNoise: boolean,
): Signal | null {
  if (now === null || before === null || !canTellNoise) {
    return null;
  }
  const isWithinMargin = Math.abs(now - before) <= margin + ROUNDING_ERROR;
  return isWithinMargin ? Signal.NOISE : Signal.SIGNAL;
}
