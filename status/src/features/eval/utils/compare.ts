import { CaseFilter } from "@/features/eval/types/case-filter";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import { Criterion } from "@/features/eval/types/criterion";
import { Grade } from "@/features/eval/types/grade";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { CriterionScores } from "@/features/eval/types/criterion-scores";
import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { RateRow } from "@/features/eval/types/rate-row";

export const CRITERIA: Criterion[] = [Criterion.DETECT, Criterion.FALSE_POSITIVE, Criterion.EVIDENCE];

export const ROUNDING_ERROR: number = 1e-9;
const STRONG_FROM: number = 0.8;
const ADEQUATE_FROM: number = 0.5;
const GRADE_RANK: Record<Grade, number> = {
  [Grade.WEAK]: 0,
  [Grade.ADEQUATE]: 1,
  [Grade.STRONG]: 2,
};

export function getCriterionScore(scores: CriterionScores, criterion: string): number | null {
  return (scores as Record<string, number | null | undefined>)[criterion] ?? null;
}

export function getGrade(score: number): Grade {
  if (score >= STRONG_FROM) {
    return Grade.STRONG;
  }
  return score >= ADEQUATE_FROM ? Grade.ADEQUATE : Grade.WEAK;
}

export function getAverage(values: readonly (number | null)[]): number | null {
  const numbers: number[] = values.filter((value: number | null): value is number => value !== null);
  return numbers.length === 0 ? null : sumNumbers(numbers) / numbers.length;
}

function sumNumbers(values: readonly number[]): number {
  return values.reduce((sum: number, value: number): number => sum + value, 0);
}

export function makeColumns(candidate: EvalSummary, baseline: EvalSummary | null): MatrixColumn[] {
  const graderColumns: MatrixColumn[] = makeGraderColumns([...getAllGraders(candidate), ...getAllGraders(baseline)]);
  const scoredCriteria: Criterion[] = CRITERIA.filter((criterion: Criterion): boolean => hasCriterionScore(candidate, criterion) || hasCriterionScore(baseline, criterion));
  const criterionColumns = scoredCriteria.map((criterion: Criterion) => ({
    kind: ColumnKind.CRITERION,
    name: criterion,
    criterion,
  }));
  return [...graderColumns, ...criterionColumns];
}

function getAllGraders(summary: EvalSummary | null): EvalGrader[] {
  if (summary === null) {
    return [];
  }
  return summary.cases.flatMap((evalCase: EvalCase): EvalGrader[] => evalCase.graders);
}

function makeGraderColumns(graders: readonly EvalGrader[]): MatrixColumn[] {
  const criterionByName: Map<string, string> = new Map<string, string>();
  for (const grader of graders) {
    criterionByName.set(grader.name, grader.criterion);
  }
  const columns: MatrixColumn[] = [];
  for (const [name, criterion] of criterionByName) {
    columns.push({ kind: ColumnKind.GRADER, name, criterion });
  }
  return columns.sort((left: MatrixColumn, right: MatrixColumn): number => {
    const orderGap: number = getCriterionOrder(left.criterion) - getCriterionOrder(right.criterion);
    return orderGap === 0 ? left.name.localeCompare(right.name) : orderGap;
  });
}

function getCriterionOrder(criterion: string): number {
  const index: number = CRITERIA.indexOf(criterion as Criterion);
  return index === -1 ? CRITERIA.length : index;
}

function hasCriterionScore(summary: EvalSummary | null, criterion: Criterion): boolean {
  return summary !== null && getCriterionScore(summary.criteria, criterion) !== null;
}

export function compareCases(candidate: EvalSummary, baseline: EvalSummary | null, columns: readonly MatrixColumn[]): CaseDiff[] {
  return candidate.cases.map((evalCase: EvalCase) => {
    const baselineCase: EvalCase | null = baseline?.cases.find((found: EvalCase): boolean => found.name === evalCase.name) ?? null;
    const cells: MatrixCell[] = columns.map((column: MatrixColumn): MatrixCell => compareCell(column, evalCase, baselineCase));
    const graderCells: MatrixCell[] = cells.filter((cell: MatrixCell): boolean => cell.column.kind === ColumnKind.GRADER && cell.candidate !== null);
    const criterionCells: MatrixCell[] = cells.filter((cell: MatrixCell): boolean => cell.column.kind === ColumnKind.CRITERION);
    return {
      evalCase,
      baselineCase,
      cells,
      regressedCount: cells.filter((cell: MatrixCell): boolean => cell.change === CellChange.REGRESSED).length,
      improvedCount: cells.filter((cell: MatrixCell): boolean => cell.change === CellChange.IMPROVED).length,
      passedGraderCount: graderCells.filter((cell: MatrixCell): boolean => cell.candidate === 1).length,
      graderCount: graderCells.length,
      criterionAverage: getAverage(criterionCells.map((cell: MatrixCell): number | null => cell.candidate)),
    };
  });
}

function compareCell(column: MatrixColumn, candidate: EvalCase, baseline: EvalCase | null): MatrixCell {
  const current: CellValue = readCell(column, candidate);
  const previous: CellValue = readCell(column, baseline);
  return {
    column,
    candidate: current.value,
    baseline: previous.value,
    change: getCellChange(column.kind, current.value, previous.value),
    runs: current.runs,
    baselineRuns: previous.runs,
  };
}

interface CellValue {
  value: number | null;
  runs: number;
}

function readCell(column: MatrixColumn, evalCase: EvalCase | null): CellValue {
  if (evalCase === null) {
    return { value: null, runs: 0 };
  }
  if (column.kind === ColumnKind.CRITERION) {
    return { value: getCriterionScore(evalCase.criteria, column.name), runs: 0 };
  }
  const grader: EvalGrader | undefined = evalCase.graders.find((found: EvalGrader): boolean => found.name === column.name);
  if (grader === undefined) {
    return { value: null, runs: 0 };
  }
  return { value: grader.passRate, runs: grader.runs };
}

function getCellChange(kind: ColumnKind, candidate: number | null, baseline: number | null): CellChange {
  if (candidate === null) {
    return CellChange.SAME;
  }
  if (baseline === null) {
    return CellChange.NEW;
  }
  // 평가 항목의 점수는 조금씩 흔들려서 등급이 바뀔 때만 달라졌다고 본다
  const difference: number = kind === ColumnKind.CRITERION ? GRADE_RANK[getGrade(candidate)] - GRADE_RANK[getGrade(baseline)] : candidate - baseline;
  if (Math.abs(difference) < ROUNDING_ERROR) {
    return CellChange.SAME;
  }
  return difference < 0 ? CellChange.REGRESSED : CellChange.IMPROVED;
}

export function filterCases(diffs: CaseDiff[], filter: CaseFilter): CaseDiff[] {
  switch (filter) {
    case CaseFilter.ALL:
      return diffs;
    case CaseFilter.REGRESSED:
      return diffs.filter((diff: CaseDiff): boolean => diff.regressedCount > 0);
    case CaseFilter.IMPROVED:
      return diffs.filter((diff: CaseDiff): boolean => diff.improvedCount > 0);
    case CaseFilter.FAILED:
      return diffs.filter((diff: CaseDiff): boolean => !diff.evalCase.allPassed);
  }
}

export interface Hotspot {
  column: MatrixColumn;
  count: number;
}

export function getRegressionHotspots(diffs: readonly CaseDiff[]): Hotspot[] {
  const hotspotByColumn: Map<string, Hotspot> = new Map<string, Hotspot>();
  for (const cell of diffs.flatMap((diff: CaseDiff): MatrixCell[] => diff.cells)) {
    if (cell.change !== CellChange.REGRESSED) {
      continue;
    }
    const key: string = `${cell.column.kind}:${cell.column.name}`;
    const countSoFar: number = hotspotByColumn.get(key)?.count ?? 0;
    hotspotByColumn.set(key, { column: cell.column, count: countSoFar + 1 });
  }
  return [...hotspotByColumn.values()].sort((left: Hotspot, right: Hotspot): number => right.count - left.count);
}

export function makeGraderRateRows(candidate: EvalSummary, baseline: EvalSummary | null, columns: readonly MatrixColumn[]): RateRow[] {
  const graderColumns: MatrixColumn[] = columns.filter((column: MatrixColumn): boolean => column.kind === ColumnKind.GRADER);
  return graderColumns.map((column: MatrixColumn) => ({
    name: column.name,
    candidate: getGraderRate(candidate, column.name),
    baseline: getGraderRate(baseline, column.name),
  }));
}

function getGraderRate(summary: EvalSummary | null, name: string): number | null {
  const graders: EvalGrader[] = getAllGraders(summary).filter((grader: EvalGrader): boolean => grader.name === name);
  return getAverage(graders.map((grader: EvalGrader): number => grader.passRate));
}

export function makeJudgeRateRows(candidate: EvalSummary, baseline: EvalSummary | null): RateRow[] {
  const rows = CRITERIA.map((criterion: Criterion) => ({
    name: criterion,
    candidate: getJudgeRate(candidate, criterion),
    baseline: getJudgeRate(baseline, criterion),
  }));
  return rows.filter((row): boolean => row.candidate !== null || row.baseline !== null);
}

function getJudgeRate(summary: EvalSummary | null, criterion: string): number | null {
  const graders: EvalGrader[] = getAllGraders(summary).filter((grader: EvalGrader): boolean => grader.criterion === criterion);
  const judged: number = sumNumbers(graders.map((grader: EvalGrader): number => grader.judged));
  const unanimous: number = sumNumbers(graders.map((grader: EvalGrader): number => grader.unanimous));
  return judged === 0 ? null : unanimous / judged;
}
