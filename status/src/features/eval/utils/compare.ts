import { CaseFilter } from "@/features/eval/types/case-filter";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import { Criterion } from "@/features/eval/types/criterion";
import { Grade } from "@/features/eval/types/grade";
import { KpiKey } from "@/features/eval/types/kpi-key";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { Signal } from "@/features/eval/types/signal";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { CriterionScores } from "@/features/eval/types/criterion-scores";
import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { Kpi } from "@/features/eval/types/kpi";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { RateRow } from "@/features/eval/types/rate-row";
import type { Hotspot } from "@/features/eval/types/hotspot";

export const CRITERIA: readonly Criterion[] = [Criterion.DETECT, Criterion.FALSE_POSITIVE, Criterion.EVIDENCE];

const ROUNDING_ERROR: number = 1e-9;
const STRONG_FROM: number = 0.8;
const ADEQUATE_FROM: number = 0.5;
const GRADE_RANK: Record<Grade, number> = { [Grade.WEAK]: 0, [Grade.ADEQUATE]: 1, [Grade.STRONG]: 2 };

function getCriterionScore(scores: CriterionScores, criterion: string): number | null {
  return (scores as Readonly<Record<string, number | null | undefined>>)[criterion] ?? null;
}

function getAverage(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum: number, value: number): number => sum + value, 0) / values.length;
}

function removeNulls(values: readonly (number | null)[]): number[] {
  return values.filter((value: number | null): value is number => value !== null);
}

export function getGrade(score: number): Grade {
  if (score >= STRONG_FROM) {
    return Grade.STRONG;
  }
  return score >= ADEQUATE_FROM ? Grade.ADEQUATE : Grade.WEAK;
}

function getCellChange(kind: ColumnKind, now: number | null, before: number | null): CellChange {
  if (now === null || before === null) {
    return CellChange.NEW;
  }
  const difference: number = kind === ColumnKind.AXIS
    ? GRADE_RANK[getGrade(now)] - GRADE_RANK[getGrade(before)]
    : now - before;
  if (Math.abs(difference) < ROUNDING_ERROR) {
    return CellChange.SAME;
  }
  return difference < 0 ? CellChange.REGRESSED : CellChange.IMPROVED;
}

function getCriterionOrder(criterion: string): number {
  const index: number = CRITERIA.indexOf(criterion as Criterion);
  return index === -1 ? CRITERIA.length : index;
}

export function makeColumns(now: EvalSummary, before: EvalSummary | null): MatrixColumn[] {
  const cases: readonly EvalCase[] = [...now.cases, ...(before?.cases ?? [])];
  const gates: Map<string, string> = new Map();
  for (const grader of cases.flatMap((evalCase: EvalCase): readonly EvalGrader[] => evalCase.graders)) {
    gates.set(grader.name, grader.criterion);
  }
  const gateColumns: MatrixColumn[] = [...gates]
    .map(([name, criterion]: [string, string]): MatrixColumn => ({ kind: ColumnKind.GATE, name: name, criterion: criterion }))
    .sort((a: MatrixColumn, b: MatrixColumn): number => getCriterionOrder(a.criterion) - getCriterionOrder(b.criterion) || a.name.localeCompare(b.name));
  const axisColumns: MatrixColumn[] = CRITERIA
    .filter((criterion: Criterion): boolean => getCriterionScore(now.criteria, criterion) !== null || (before !== null && getCriterionScore(before.criteria, criterion) !== null))
    .map((criterion: Criterion): MatrixColumn => ({ kind: ColumnKind.AXIS, name: criterion, criterion: criterion }));
  return [...gateColumns, ...axisColumns];
}

interface CellValue {
  readonly value: number | null;
  readonly runs: number;
}

function getCellValue(column: MatrixColumn, evalCase: EvalCase | null): CellValue {
  if (evalCase === null) {
    return { value: null, runs: 0 };
  }
  if (column.kind === ColumnKind.AXIS) {
    return { value: getCriterionScore(evalCase.criteria, column.name), runs: 0 };
  }
  const grader: EvalGrader | null = evalCase.graders.find((found: EvalGrader): boolean => found.name === column.name) ?? null;
  return grader === null ? { value: null, runs: 0 } : { value: grader.passRate, runs: grader.runs };
}

export function compareCases(now: EvalSummary, before: EvalSummary | null, columns: readonly MatrixColumn[]): CaseDiff[] {
  return now.cases.map((evalCase: EvalCase): CaseDiff => {
    const old: EvalCase | null = before?.cases.find((found: EvalCase): boolean => found.name === evalCase.name) ?? null;
    const cells: MatrixCell[] = columns.map((column: MatrixColumn): MatrixCell => {
      const current: CellValue = getCellValue(column, evalCase);
      const previous: CellValue = getCellValue(column, old);
      return {
        column: column,
        now: current.value,
        before: previous.value,
        change: current.value === null ? CellChange.SAME : getCellChange(column.kind, current.value, previous.value),
        runs: current.runs,
      };
    });
    const gates: MatrixCell[] = cells.filter((cell: MatrixCell): boolean => cell.column.kind === ColumnKind.GATE && cell.now !== null);
    const axes: number[] = removeNulls(cells.filter((cell: MatrixCell): boolean => cell.column.kind === ColumnKind.AXIS).map((cell: MatrixCell): number | null => cell.now));
    return {
      evalCase: evalCase,
      before: old,
      cells: cells,
      regressedCount: cells.filter((cell: MatrixCell): boolean => cell.change === CellChange.REGRESSED).length,
      improvedCount: cells.filter((cell: MatrixCell): boolean => cell.change === CellChange.IMPROVED).length,
      gatesPassed: gates.filter((cell: MatrixCell): boolean => cell.now === 1).length,
      gatesTotal: gates.length,
      axisMean: getAverage(axes),
    };
  });
}

export function filterCases(diffs: readonly CaseDiff[], filter: CaseFilter): CaseDiff[] {
  switch (filter) {
    case CaseFilter.ALL:
      return [...diffs];
    case CaseFilter.REGRESSED:
      return diffs.filter((diff: CaseDiff): boolean => diff.regressedCount > 0);
    case CaseFilter.IMPROVED:
      return diffs.filter((diff: CaseDiff): boolean => diff.improvedCount > 0);
    case CaseFilter.FAILED:
      return diffs.filter((diff: CaseDiff): boolean => !diff.evalCase.allPassed);
  }
}

export function getRegressionHotspots(diffs: readonly CaseDiff[]): Hotspot[] {
  const counts: Map<string, Hotspot> = new Map();
  for (const cell of diffs.flatMap((diff: CaseDiff): readonly MatrixCell[] => diff.cells)) {
    if (cell.change !== CellChange.REGRESSED) {
      continue;
    }
    const key: string = `${cell.column.kind}:${cell.column.name}`;
    counts.set(key, { column: cell.column, count: (counts.get(key)?.count ?? 0) + 1 });
  }
  return [...counts.values()].sort((a: Hotspot, b: Hotspot): number => b.count - a.count);
}

function getGateRate(summary: EvalSummary | null, name: string): number | null {
  const rates: number[] = (summary?.cases ?? [])
    .flatMap((evalCase: EvalCase): readonly EvalGrader[] => evalCase.graders)
    .filter((grader: EvalGrader): boolean => grader.name === name)
    .map((grader: EvalGrader): number => grader.passRate);
  return getAverage(rates);
}

export function makeGateRateRows(now: EvalSummary, before: EvalSummary | null, columns: readonly MatrixColumn[]): RateRow[] {
  return columns
    .filter((column: MatrixColumn): boolean => column.kind === ColumnKind.GATE)
    .map((column: MatrixColumn): RateRow => ({ name: column.name, now: getGateRate(now, column.name), before: getGateRate(before, column.name) }));
}

function getJudgeRate(summary: EvalSummary | null, criterion: string): number | null {
  const graders: EvalGrader[] = (summary?.cases ?? [])
    .flatMap((evalCase: EvalCase): readonly EvalGrader[] => evalCase.graders)
    .filter((grader: EvalGrader): boolean => grader.criterion === criterion);
  const judged: number = graders.reduce((sum: number, grader: EvalGrader): number => sum + grader.judged, 0);
  return judged === 0 ? null : graders.reduce((sum: number, grader: EvalGrader): number => sum + grader.unanimous, 0) / judged;
}

export function makeJudgeRateRows(now: EvalSummary, before: EvalSummary | null): RateRow[] {
  return CRITERIA
    .map((criterion: Criterion): RateRow => ({ name: criterion, now: getJudgeRate(now, criterion), before: getJudgeRate(before, criterion) }))
    .filter((row: RateRow): boolean => row.now !== null || row.before !== null);
}

export function getAxisScore(point: EvalPoint): number | null {
  return getAverage(removeNulls(CRITERIA.map((criterion: Criterion): number | null => getCriterionScore(point.criteria, criterion))));
}

export function getPointCriterionScore(point: EvalPoint, criterion: string): number | null {
  return getCriterionScore(point.criteria, criterion);
}

export function getSignal(now: number | null, before: number | null, margin: number, canTellNoise: boolean): Signal | null {
  if (now === null || before === null || !canTellNoise) {
    return null;
  }
  return Math.abs(now - before) <= margin + ROUNDING_ERROR ? Signal.NOISE : Signal.SIGNAL;
}

interface KpiSpec {
  readonly key: KpiKey;
  readonly unit: MetricUnit;
  readonly higherIsBetter: boolean;
  readonly getValue: (point: EvalPoint) => number | null;
}

const KPI_SPECS: readonly KpiSpec[] = [
  { key: KpiKey.ALL_GATES_PASS, unit: MetricUnit.PERCENT, higherIsBetter: true, getValue: (point: EvalPoint): number | null => point.allGatesPass },
  { key: KpiKey.GATE_PASS_RATE, unit: MetricUnit.PERCENT, higherIsBetter: true, getValue: (point: EvalPoint): number | null => point.gatePassRate },
  { key: KpiKey.AXIS_SCORE, unit: MetricUnit.SCORE, higherIsBetter: true, getValue: getAxisScore },
  { key: KpiKey.JUDGE_REPRO, unit: MetricUnit.PERCENT, higherIsBetter: true, getValue: (point: EvalPoint): number | null => point.judgeRepro },
  { key: KpiKey.LATENCY, unit: MetricUnit.SECONDS, higherIsBetter: false, getValue: (point: EvalPoint): number | null => point.latencyP50 },
  { key: KpiKey.COST, unit: MetricUnit.USD, higherIsBetter: false, getValue: (point: EvalPoint): number => point.costUsd },
];

export function makeTrendPoints(history: readonly EvalPoint[], now: EvalPoint): EvalPoint[] {
  return history.some((point: EvalPoint): boolean => point.sha === now.sha && point.at === now.at) ? [...history] : [...history, now];
}

export function makeKpis(now: EvalSummary, before: EvalSummary | null, history: readonly EvalPoint[]): Kpi[] {
  const points: EvalPoint[] = makeTrendPoints(history, now);
  const canTellNoise: boolean = now.runs > 1 || history.length > 1;
  return KPI_SPECS.map((spec: KpiSpec): Kpi => {
    const value: number | null = spec.getValue(now);
    const old: number | null = before === null ? null : spec.getValue(before);
    const isRatio: boolean = spec.unit === MetricUnit.PERCENT || spec.unit === MetricUnit.SCORE;
    return {
      key: spec.key,
      now: value,
      before: old,
      unit: spec.unit,
      higherIsBetter: spec.higherIsBetter,
      trend: points.map(spec.getValue),
      signal: isRatio ? getSignal(value, old, now.margin, canTellNoise) : null,
    };
  });
}

export function countRegressions(diffs: readonly CaseDiff[]): number {
  return diffs.reduce((sum: number, diff: CaseDiff): number => sum + diff.regressedCount, 0);
}

// 예전 엔진은 같은 커밋을 다시 돌릴 때마다 줄을 더 붙였고 마지막 줄이 맞는 결과다
export function removeRepeatedCommits(history: readonly EvalPoint[]): EvalPoint[] {
  return history.filter((point: EvalPoint, index: number): boolean => history.findLastIndex((found: EvalPoint): boolean => found.sha === point.sha) === index);
}

export function findPreviousPoint(history: readonly EvalPoint[]): EvalPoint | undefined {
  const latest: EvalPoint | undefined = history.at(-1);
  return history.findLast((point: EvalPoint): boolean => point.sha !== latest?.sha && !point.partial);
}

// 엔진의 eval/compare.js 와 규칙이 다르면 화면과 PR 의 판정이 어긋난다
export function isSameCondition(now: EvalPoint, before: EvalPoint): boolean {
  return now.model === before.model && now.judgeModel === before.judgeModel && now.runs === before.runs;
}
