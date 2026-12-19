import {
  type CaseDiff,
  CaseFilter,
  CellChange,
  ColumnKind,
  Criterion,
  type CriterionScores,
  type EvalCase,
  type EvalGrader,
  type EvalPoint,
  type EvalSummary,
  Grade,
  type Kpi,
  KpiKey,
  type MatrixCell,
  type MatrixColumn,
  MetricUnit,
  type RateRow,
  Signal,
} from "@/features/eval/types/eval";

export const CRITERIA: readonly Criterion[] = [Criterion.DETECT, Criterion.FALSE_POSITIVE, Criterion.EVIDENCE];

// 같은 통과율인지 볼 때 소수 계산의 오차를 넘긴다
const EPSILON: number = 1e-9;
const STRONG_FROM: number = 0.8;
const ADEQUATE_FROM: number = 0.5;
const GRADE_RANK: Record<Grade, number> = { [Grade.WEAK]: 0, [Grade.ADEQUATE]: 1, [Grade.STRONG]: 2 };

function criterionScore(scores: CriterionScores, criterion: string): number | null {
  return (scores as Readonly<Record<string, number | null | undefined>>)[criterion] ?? null;
}

function mean(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum: number, value: number) => sum + value, 0) / values.length;
}

function present(values: readonly (number | null)[]): number[] {
  return values.filter((value: number | null): value is number => value !== null);
}

export function gradeOf(score: number): Grade {
  if (score >= STRONG_FROM) {
    return Grade.STRONG;
  }
  return score >= ADEQUATE_FROM ? Grade.ADEQUATE : Grade.WEAK;
}

function changeOf(kind: ColumnKind, now: number | null, before: number | null): CellChange {
  if (now === null || before === null) {
    return CellChange.NEW;
  }
  // 기준 점수는 등급이 바뀔 때만 회귀로 본다. 채점기 하나의 작은 흔들림이 칸 전체를 빨갛게 만들지 않게 한다
  const difference: number = kind === ColumnKind.AXIS
    ? GRADE_RANK[gradeOf(now)] - GRADE_RANK[gradeOf(before)]
    : now - before;
  if (Math.abs(difference) < EPSILON) {
    return CellChange.SAME;
  }
  return difference < 0 ? CellChange.REGRESSED : CellChange.IMPROVED;
}

function criterionOrder(criterion: string): number {
  const index: number = CRITERIA.indexOf(criterion as Criterion);
  return index === -1 ? CRITERIA.length : index;
}

/** 표의 열입니다. 두 결과의 채점기를 모두 기준 순서로 늘어놓고, 그 뒤에 결과에 있는 기준을 둡니다. */
export function columnsOf(now: EvalSummary, before: EvalSummary | null): MatrixColumn[] {
  const cases: readonly EvalCase[] = [...now.cases, ...(before?.cases ?? [])];
  const gates: Map<string, string> = new Map();
  for (const grader of cases.flatMap((evalCase: EvalCase) => evalCase.graders)) {
    gates.set(grader.name, grader.criterion);
  }
  const gateColumns: MatrixColumn[] = [...gates]
    .map(([name, criterion]: [string, string]) => ({ kind: ColumnKind.GATE, name: name, criterion: criterion }))
    .sort((a: MatrixColumn, b: MatrixColumn) => criterionOrder(a.criterion) - criterionOrder(b.criterion) || a.name.localeCompare(b.name));
  const axisColumns: MatrixColumn[] = CRITERIA
    .filter((criterion: Criterion) => criterionScore(now.criteria, criterion) !== null || (before !== null && criterionScore(before.criteria, criterion) !== null))
    .map((criterion: Criterion) => ({ kind: ColumnKind.AXIS, name: criterion, criterion: criterion }));
  return [...gateColumns, ...axisColumns];
}

function cellOf(column: MatrixColumn, evalCase: EvalCase | null): { value: number | null; runs: number } {
  if (evalCase === null) {
    return { value: null, runs: 0 };
  }
  if (column.kind === ColumnKind.AXIS) {
    return { value: criterionScore(evalCase.criteria, column.name), runs: 0 };
  }
  const grader: EvalGrader | undefined = evalCase.graders.find((found: EvalGrader) => found.name === column.name);
  return grader === undefined ? { value: null, runs: 0 } : { value: grader.passRate, runs: grader.runs };
}

/** 사례마다 칸을 기준 결과와 견줍니다. 사례 이름으로 짝을 짓습니다. */
export function diffCases(now: EvalSummary, before: EvalSummary | null, columns: readonly MatrixColumn[]): CaseDiff[] {
  return now.cases.map((evalCase: EvalCase) => {
    const old: EvalCase | null = before?.cases.find((found: EvalCase) => found.name === evalCase.name) ?? null;
    const cells: MatrixCell[] = columns.map((column: MatrixColumn) => {
      const current: { value: number | null; runs: number } = cellOf(column, evalCase);
      const previous: { value: number | null; runs: number } = cellOf(column, old);
      return {
        column: column,
        now: current.value,
        before: previous.value,
        change: current.value === null ? CellChange.SAME : changeOf(column.kind, current.value, previous.value),
        runs: current.runs,
      };
    });
    const gates: MatrixCell[] = cells.filter((cell: MatrixCell) => cell.column.kind === ColumnKind.GATE && cell.now !== null);
    const axes: number[] = present(cells.filter((cell: MatrixCell) => cell.column.kind === ColumnKind.AXIS).map((cell: MatrixCell) => cell.now));
    return {
      evalCase: evalCase,
      before: old,
      cells: cells,
      regressed: cells.filter((cell: MatrixCell) => cell.change === CellChange.REGRESSED).length,
      improved: cells.filter((cell: MatrixCell) => cell.change === CellChange.IMPROVED).length,
      gatesPassed: gates.filter((cell: MatrixCell) => cell.now === 1).length,
      gatesTotal: gates.length,
      axisMean: mean(axes),
    };
  });
}

export function filterCases(diffs: readonly CaseDiff[], filter: CaseFilter): CaseDiff[] {
  switch (filter) {
    case CaseFilter.ALL:
      return [...diffs];
    case CaseFilter.REGRESSED:
      return diffs.filter((diff: CaseDiff) => diff.regressed > 0);
    case CaseFilter.IMPROVED:
      return diffs.filter((diff: CaseDiff) => diff.improved > 0);
    case CaseFilter.FAILED:
      return diffs.filter((diff: CaseDiff) => !diff.evalCase.allPassed);
  }
}

/** 회귀가 많은 열부터입니다. 회귀가 없는 열은 뺍니다. */
export function regressionHotspots(diffs: readonly CaseDiff[]): { column: MatrixColumn; count: number }[] {
  const counts: Map<string, { column: MatrixColumn; count: number }> = new Map();
  for (const cell of diffs.flatMap((diff: CaseDiff) => diff.cells)) {
    if (cell.change !== CellChange.REGRESSED) {
      continue;
    }
    const key: string = `${cell.column.kind}:${cell.column.name}`;
    counts.set(key, { column: cell.column, count: (counts.get(key)?.count ?? 0) + 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

function gateRate(summary: EvalSummary | null, name: string): number | null {
  const rates: number[] = (summary?.cases ?? [])
    .flatMap((evalCase: EvalCase) => evalCase.graders)
    .filter((grader: EvalGrader) => grader.name === name)
    .map((grader: EvalGrader) => grader.passRate);
  return mean(rates);
}

/** 채점기마다 사례를 모은 통과율입니다. */
export function gateRates(now: EvalSummary, before: EvalSummary | null, columns: readonly MatrixColumn[]): RateRow[] {
  return columns
    .filter((column: MatrixColumn) => column.kind === ColumnKind.GATE)
    .map((column: MatrixColumn) => ({ name: column.name, now: gateRate(now, column.name), before: gateRate(before, column.name) }));
}

function judgeRate(summary: EvalSummary | null, criterion: string): number | null {
  const graders: EvalGrader[] = (summary?.cases ?? [])
    .flatMap((evalCase: EvalCase) => evalCase.graders)
    .filter((grader: EvalGrader) => grader.criterion === criterion);
  const judged: number = graders.reduce((sum: number, grader: EvalGrader) => sum + grader.judged, 0);
  return judged === 0 ? null : graders.reduce((sum: number, grader: EvalGrader) => sum + grader.unanimous, 0) / judged;
}

/** 기준마다 채점 모델의 세 표가 같았던 비율입니다. 채점 모델을 쓰지 않은 기준은 뺍니다. */
export function judgeRates(now: EvalSummary, before: EvalSummary | null): RateRow[] {
  return CRITERIA
    .map((criterion: Criterion) => ({ name: criterion, now: judgeRate(now, criterion), before: judgeRate(before, criterion) }))
    .filter((row: RateRow) => row.now !== null || row.before !== null);
}

export function axisScoreOf(point: EvalPoint): number | null {
  return mean(present(CRITERIA.map((criterion: Criterion) => criterionScore(point.criteria, criterion))));
}

export function criterionScoreOf(point: EvalPoint, criterion: string): number | null {
  return criterionScore(point.criteria, criterion);
}

/**
 * 차이가 반복해도 날 만한지입니다. 같은 사례를 여러 번 돌렸거나 추이가 있어야 흔들림을 말할 수 있고, 0~1 지표만 여유와 견줍니다.
 *
 * @param margin - 엔진의 CLAUDE_EVAL_MARGIN. 이만큼 떨어져도 PR 을 막지 않는 폭입니다.
 */
export function signalOf(now: number | null, before: number | null, margin: number, canTellNoise: boolean): Signal | null {
  if (now === null || before === null || !canTellNoise) {
    return null;
  }
  return Math.abs(now - before) <= margin + EPSILON ? Signal.NOISE : Signal.SIGNAL;
}

interface KpiSpec {
  readonly key: KpiKey;
  readonly unit: MetricUnit;
  readonly higherIsBetter: boolean;
  readonly valueOf: (point: EvalPoint) => number | null;
}

const KPI_SPECS: readonly KpiSpec[] = [
  { key: KpiKey.ALL_GATES_PASS, unit: MetricUnit.PERCENT, higherIsBetter: true, valueOf: (point: EvalPoint) => point.allGatesPass },
  { key: KpiKey.GATE_PASS_RATE, unit: MetricUnit.PERCENT, higherIsBetter: true, valueOf: (point: EvalPoint) => point.gatePassRate },
  { key: KpiKey.AXIS_SCORE, unit: MetricUnit.SCORE, higherIsBetter: true, valueOf: axisScoreOf },
  { key: KpiKey.JUDGE_REPRO, unit: MetricUnit.PERCENT, higherIsBetter: true, valueOf: (point: EvalPoint) => point.judgeRepro },
  { key: KpiKey.LATENCY, unit: MetricUnit.SECONDS, higherIsBetter: false, valueOf: (point: EvalPoint) => point.latencyP50 },
  { key: KpiKey.COST, unit: MetricUnit.USD, higherIsBetter: false, valueOf: (point: EvalPoint) => point.costUsd },
];

/** 추이입니다. 후보가 아직 기록에 없는 결과(PR)면 끝에 붙입니다. */
export function trendPoints(history: readonly EvalPoint[], now: EvalPoint): EvalPoint[] {
  return history.some((point: EvalPoint) => point.sha === now.sha && point.at === now.at) ? [...history] : [...history, now];
}

export function kpisOf(now: EvalSummary, before: EvalSummary | null, history: readonly EvalPoint[]): Kpi[] {
  const points: EvalPoint[] = trendPoints(history, now);
  const canTellNoise: boolean = now.runs > 1 || history.length > 1;
  return KPI_SPECS.map((spec: KpiSpec) => {
    const value: number | null = spec.valueOf(now);
    const old: number | null = before === null ? null : spec.valueOf(before);
    const isRatio: boolean = spec.unit === MetricUnit.PERCENT || spec.unit === MetricUnit.SCORE;
    return {
      key: spec.key,
      now: value,
      before: old,
      unit: spec.unit,
      higherIsBetter: spec.higherIsBetter,
      trend: points.map(spec.valueOf),
      signal: isRatio ? signalOf(value, old, now.margin, canTellNoise) : null,
    };
  });
}

/** 기준 결과와 견준 회귀 칸 수입니다. 0 이면 통과로 봅니다. */
export function regressionCount(diffs: readonly CaseDiff[]): number {
  return diffs.reduce((sum: number, diff: CaseDiff) => sum + diff.regressed, 0);
}

/** 한 커밋에 한 줄만 남깁니다. 예전 엔진은 같은 커밋을 다시 돌리면 줄을 더 붙였고, 그 커밋의 파일은 뒤 줄의 결과입니다. */
export function uniqueHistory(history: readonly EvalPoint[]): EvalPoint[] {
  return history.filter((point: EvalPoint, index: number) => history.findLastIndex((found: EvalPoint) => found.sha === point.sha) === index);
}

/** 기본 브랜치 최신과 견줄 기본 기준입니다. 최신과 다른 커밋 가운데 막음 결과가 아닌 가장 최근 것입니다. */
export function previousPointOf(history: readonly EvalPoint[]): EvalPoint | undefined {
  const latest: EvalPoint | undefined = history.at(-1);
  return history.findLast((point: EvalPoint) => point.sha !== latest?.sha && !point.partial);
}

/** 모델, 채점 모델, 반복 횟수가 같아야 차이를 스킬 탓으로 볼 수 있습니다. 엔진의 compare.js 와 같은 규칙입니다. */
export function isSameCondition(now: EvalPoint, before: EvalPoint): boolean {
  return now.model === before.model && now.judgeModel === before.judgeModel && now.runs === before.runs;
}
