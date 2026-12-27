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
import { isRatio } from "@/features/eval/utils/eval";

export const CRITERIA: readonly Criterion[] = [Criterion.DETECT, Criterion.FALSE_POSITIVE, Criterion.EVIDENCE];

const ROUNDING_ERROR = 1e-9;
const STRONG_FROM = 0.8;
const ADEQUATE_FROM = 0.5;
const GRADE_RANK: Record<Grade, number> = { [Grade.WEAK]: 0, [Grade.ADEQUATE]: 1, [Grade.STRONG]: 2 };

export function getCriterionScore(scores: CriterionScores, criterion: string): number | null {
  return (scores as Readonly<Record<string, number | null | undefined>>)[criterion] ?? null;
}

function addAll(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

function getAverage(values: readonly number[]): number | null {
  return values.length === 0 ? null : addAll(values) / values.length;
}

function removeNulls(values: readonly (number | null)[]): number[] {
  return values.filter((value) => value !== null);
}

function getAllGraders(summary: EvalSummary | null): EvalGrader[] {
  return (summary?.cases ?? []).flatMap((evalCase) => evalCase.graders);
}

export function getGrade(score: number): Grade {
  if (score >= STRONG_FROM) {
    return Grade.STRONG;
  }
  return score >= ADEQUATE_FROM ? Grade.ADEQUATE : Grade.WEAK;
}

function getCellChange(kind: ColumnKind, now: number | null, before: number | null): CellChange {
  if (now === null) {
    return CellChange.SAME;
  }
  if (before === null) {
    return CellChange.NEW;
  }
  const difference = kind === ColumnKind.AXIS
    ? GRADE_RANK[getGrade(now)] - GRADE_RANK[getGrade(before)]
    : now - before;
  if (Math.abs(difference) < ROUNDING_ERROR) {
    return CellChange.SAME;
  }
  return difference < 0 ? CellChange.REGRESSED : CellChange.IMPROVED;
}

function getCriterionOrder(criterion: string): number {
  const index = CRITERIA.indexOf(criterion as Criterion);
  return index === -1 ? CRITERIA.length : index;
}

function makeGateColumns(graders: readonly EvalGrader[]): MatrixColumn[] {
  const criterionByName = new Map(graders.map((grader): [string, string] => [grader.name, grader.criterion]));
  return [...criterionByName]
    .map(([name, criterion]): MatrixColumn => ({ kind: ColumnKind.GATE, name: name, criterion: criterion }))
    .sort((left, right) =>
      getCriterionOrder(left.criterion) - getCriterionOrder(right.criterion) || left.name.localeCompare(right.name));
}

function hasCriterionScore(summary: EvalSummary | null, criterion: Criterion): boolean {
  return summary !== null && getCriterionScore(summary.criteria, criterion) !== null;
}

export function makeColumns(now: EvalSummary, before: EvalSummary | null): MatrixColumn[] {
  const axisColumns = CRITERIA
    .filter((criterion) => hasCriterionScore(now, criterion) || hasCriterionScore(before, criterion))
    .map((criterion): MatrixColumn => ({ kind: ColumnKind.AXIS, name: criterion, criterion: criterion }));
  return [...makeGateColumns([...getAllGraders(now), ...getAllGraders(before)]), ...axisColumns];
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
  const grader = evalCase.graders.find((found) => found.name === column.name);
  return { value: grader?.passRate ?? null, runs: grader?.runs ?? 0 };
}

function compareCell(column: MatrixColumn, now: EvalCase, before: EvalCase | null): MatrixCell {
  const current = getCellValue(column, now);
  const previous = getCellValue(column, before);
  return {
    column: column,
    now: current.value,
    before: previous.value,
    change: getCellChange(column.kind, current.value, previous.value),
    runs: current.runs,
  };
}

function countCells(cells: readonly MatrixCell[], change: CellChange): number {
  return cells.filter((cell) => cell.change === change).length;
}

export function compareCases(now: EvalSummary, before: EvalSummary | null, columns: readonly MatrixColumn[]): CaseDiff[] {
  return now.cases.map((evalCase): CaseDiff => {
    const old = before?.cases.find((found) => found.name === evalCase.name) ?? null;
    const cells = columns.map((column) => compareCell(column, evalCase, old));
    const gates = cells.filter((cell) => cell.column.kind === ColumnKind.GATE && cell.now !== null);
    const axes = cells.filter((cell) => cell.column.kind === ColumnKind.AXIS);
    return {
      evalCase: evalCase,
      before: old,
      cells: cells,
      regressedCount: countCells(cells, CellChange.REGRESSED),
      improvedCount: countCells(cells, CellChange.IMPROVED),
      gatesPassed: gates.filter((cell) => cell.now === 1).length,
      gatesTotal: gates.length,
      axisMean: getAverage(removeNulls(axes.map((cell) => cell.now))),
    };
  });
}

export function filterCases(diffs: readonly CaseDiff[], filter: CaseFilter): CaseDiff[] {
  switch (filter) {
    case CaseFilter.ALL:
      return [...diffs];
    case CaseFilter.REGRESSED:
      return diffs.filter((diff) => diff.regressedCount > 0);
    case CaseFilter.IMPROVED:
      return diffs.filter((diff) => diff.improvedCount > 0);
    case CaseFilter.FAILED:
      return diffs.filter((diff) => !diff.evalCase.allPassed);
  }
}

export function getRegressionHotspots(diffs: readonly CaseDiff[]): Hotspot[] {
  const counts = new Map<string, Hotspot>();
  for (const cell of diffs.flatMap((diff) => diff.cells)) {
    if (cell.change !== CellChange.REGRESSED) {
      continue;
    }
    const key = `${cell.column.kind}:${cell.column.name}`;
    counts.set(key, { column: cell.column, count: (counts.get(key)?.count ?? 0) + 1 });
  }
  return [...counts.values()].sort((left, right) => right.count - left.count);
}

function getGateRate(summary: EvalSummary | null, name: string): number | null {
  const graders = getAllGraders(summary).filter((grader) => grader.name === name);
  return getAverage(graders.map((grader) => grader.passRate));
}

export function makeGateRateRows(now: EvalSummary, before: EvalSummary | null, columns: readonly MatrixColumn[]): RateRow[] {
  return columns
    .filter((column) => column.kind === ColumnKind.GATE)
    .map((column): RateRow => ({ name: column.name, now: getGateRate(now, column.name), before: getGateRate(before, column.name) }));
}

function getJudgeRate(summary: EvalSummary | null, criterion: string): number | null {
  const graders = getAllGraders(summary).filter((grader) => grader.criterion === criterion);
  const judged = addAll(graders.map((grader) => grader.judged));
  const unanimous = addAll(graders.map((grader) => grader.unanimous));
  return judged === 0 ? null : unanimous / judged;
}

export function makeJudgeRateRows(now: EvalSummary, before: EvalSummary | null): RateRow[] {
  return CRITERIA
    .map((criterion): RateRow => ({ name: criterion, now: getJudgeRate(now, criterion), before: getJudgeRate(before, criterion) }))
    .filter((row) => row.now !== null || row.before !== null);
}

export function getAxisScore(point: EvalPoint): number | null {
  return getAverage(removeNulls(CRITERIA.map((criterion) => getCriterionScore(point.criteria, criterion))));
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
  { key: KpiKey.ALL_GATES_PASS, unit: MetricUnit.PERCENT, higherIsBetter: true, getValue: (point) => point.allGatesPass },
  { key: KpiKey.GATE_PASS_RATE, unit: MetricUnit.PERCENT, higherIsBetter: true, getValue: (point) => point.gatePassRate },
  { key: KpiKey.AXIS_SCORE, unit: MetricUnit.SCORE, higherIsBetter: true, getValue: getAxisScore },
  { key: KpiKey.JUDGE_REPRO, unit: MetricUnit.PERCENT, higherIsBetter: true, getValue: (point) => point.judgeRepro },
  { key: KpiKey.LATENCY, unit: MetricUnit.SECONDS, higherIsBetter: false, getValue: (point) => point.latencyP50 },
  { key: KpiKey.COST, unit: MetricUnit.USD, higherIsBetter: false, getValue: (point) => point.costUsd },
];

export function makeTrendPoints(history: readonly EvalPoint[], now: EvalPoint): EvalPoint[] {
  return history.some((point) => point.sha === now.sha && point.at === now.at) ? [...history] : [...history, now];
}

export function makeKpis(now: EvalSummary, before: EvalSummary | null, history: readonly EvalPoint[]): Kpi[] {
  const points = makeTrendPoints(history, now);
  const canTellNoise = now.runs > 1 || history.length > 1;
  return KPI_SPECS.map((spec): Kpi => {
    const value = spec.getValue(now);
    const old = before === null ? null : spec.getValue(before);
    return {
      key: spec.key,
      now: value,
      before: old,
      unit: spec.unit,
      higherIsBetter: spec.higherIsBetter,
      trend: points.map(spec.getValue),
      signal: isRatio(spec.unit) ? getSignal(value, old, now.margin, canTellNoise) : null,
    };
  });
}

export function countRegressions(diffs: readonly CaseDiff[]): number {
  return addAll(diffs.map((diff) => diff.regressedCount));
}

// 예전 엔진은 같은 커밋을 다시 돌릴 때마다 줄을 더 붙였고 마지막 줄이 맞는 결과다
export function removeRepeatedCommits(history: readonly EvalPoint[]): EvalPoint[] {
  return history.filter((point, index) => history.findLastIndex((found) => found.sha === point.sha) === index);
}

export function findPreviousPoint(history: readonly EvalPoint[]): EvalPoint | undefined {
  const latest = history.at(-1);
  return history.findLast((point) => point.sha !== latest?.sha && !point.partial);
}

// 엔진의 eval/compare.js 와 규칙이 다르면 화면과 PR 의 판정이 어긋난다
export function isSameCondition(now: EvalPoint, before: EvalPoint): boolean {
  return now.model === before.model && now.judgeModel === before.judgeModel && now.runs === before.runs;
}
