import {
  CaseFilter,
  CellChange,
  ColumnKind,
  Criterion,
  Grade,
  type CaseDiff,
  type CriterionScores,
  type EvalCase,
  type EvalGrader,
  type EvalSummary,
  type MatrixCell,
  type MatrixColumn,
  type RateRow,
} from "@/features/eval/types";

export const CRITERIA: Criterion[] = [
  Criterion.DETECT,
  Criterion.FALSE_POSITIVE,
  Criterion.EVIDENCE,
];

export const ROUNDING_ERROR = 1e-9;
const STRONG_FROM = 0.8;
const ADEQUATE_FROM = 0.5;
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

export function getAverage(values: (number | null)[]): number | null {
  const numbers = values.filter((value) => value !== null);
  return numbers.length === 0 ? null : sumNumbers(numbers) / numbers.length;
}

function sumNumbers(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

export function makeColumns(candidate: EvalSummary, baseline: EvalSummary | null): MatrixColumn[] {
  const graderColumns = makeGraderColumns([
    ...getAllGraders(candidate),
    ...getAllGraders(baseline),
  ]);
  const scoredCriteria = CRITERIA.filter(
    (criterion) =>
      hasCriterionScore(candidate, criterion) || hasCriterionScore(baseline, criterion),
  );
  const criterionColumns = scoredCriteria.map((criterion) => ({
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
  return summary.cases.flatMap((evalCase) => evalCase.graders);
}

function makeGraderColumns(graders: EvalGrader[]): MatrixColumn[] {
  const criterionByName = new Map<string, string>();
  for (const grader of graders) {
    criterionByName.set(grader.name, grader.criterion);
  }
  const columns: MatrixColumn[] = [];
  for (const [name, criterion] of criterionByName) {
    columns.push({ kind: ColumnKind.GRADER, name, criterion });
  }
  return columns.sort((left, right) => {
    const orderGap = getCriterionOrder(left.criterion) - getCriterionOrder(right.criterion);
    return orderGap === 0 ? left.name.localeCompare(right.name) : orderGap;
  });
}

function getCriterionOrder(criterion: string): number {
  const index = CRITERIA.indexOf(criterion as Criterion);
  return index === -1 ? CRITERIA.length : index;
}

function hasCriterionScore(summary: EvalSummary | null, criterion: Criterion): boolean {
  return summary !== null && getCriterionScore(summary.criteria, criterion) !== null;
}

export function compareCases(
  candidate: EvalSummary,
  baseline: EvalSummary | null,
  columns: MatrixColumn[],
): CaseDiff[] {
  return candidate.cases.map((evalCase) => {
    const baselineCase = baseline?.cases.find((found) => found.name === evalCase.name) ?? null;
    const cells = columns.map((column) => compareCell(column, evalCase, baselineCase));
    const graderCells = cells.filter(
      (cell) => cell.column.kind === ColumnKind.GRADER && cell.candidate !== null,
    );
    const criterionCells = cells.filter((cell) => cell.column.kind === ColumnKind.CRITERION);
    return {
      evalCase,
      baselineCase,
      cells,
      regressedCount: cells.filter((cell) => cell.change === CellChange.REGRESSED).length,
      improvedCount: cells.filter((cell) => cell.change === CellChange.IMPROVED).length,
      passedGraderCount: graderCells.filter((cell) => cell.candidate === 1).length,
      graderCount: graderCells.length,
      criterionAverage: getAverage(criterionCells.map((cell) => cell.candidate)),
    };
  });
}

function compareCell(
  column: MatrixColumn,
  candidate: EvalCase,
  baseline: EvalCase | null,
): MatrixCell {
  const current = readCell(column, candidate);
  const previous = readCell(column, baseline);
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
  const grader = evalCase.graders.find((found) => found.name === column.name);
  if (grader === undefined) {
    return { value: null, runs: 0 };
  }
  return { value: grader.passRate, runs: grader.runs };
}

function getCellChange(
  kind: ColumnKind,
  candidate: number | null,
  baseline: number | null,
): CellChange {
  if (candidate === null) {
    return CellChange.SAME;
  }
  if (baseline === null) {
    return CellChange.NEW;
  }
  // 평가 항목의 점수는 조금씩 흔들려서 등급이 바뀔 때만 달라졌다고 본다
  const difference =
    kind === ColumnKind.CRITERION
      ? GRADE_RANK[getGrade(candidate)] - GRADE_RANK[getGrade(baseline)]
      : candidate - baseline;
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
      return diffs.filter((diff) => diff.regressedCount > 0);
    case CaseFilter.IMPROVED:
      return diffs.filter((diff) => diff.improvedCount > 0);
    case CaseFilter.FAILED:
      return diffs.filter((diff) => !diff.evalCase.allPassed);
  }
}

interface Hotspot {
  column: MatrixColumn;
  count: number;
}

export function getRegressionHotspots(diffs: CaseDiff[]): Hotspot[] {
  const hotspotByColumn = new Map<string, Hotspot>();
  for (const cell of diffs.flatMap((diff) => diff.cells)) {
    if (cell.change !== CellChange.REGRESSED) {
      continue;
    }
    const key = `${cell.column.kind}:${cell.column.name}`;
    const countSoFar = hotspotByColumn.get(key)?.count ?? 0;
    hotspotByColumn.set(key, { column: cell.column, count: countSoFar + 1 });
  }
  return [...hotspotByColumn.values()].sort((left, right) => right.count - left.count);
}

export function makeGraderRateRows(
  candidate: EvalSummary,
  baseline: EvalSummary | null,
  columns: MatrixColumn[],
): RateRow[] {
  const graderColumns = columns.filter((column) => column.kind === ColumnKind.GRADER);
  return graderColumns.map((column) => ({
    name: column.name,
    candidate: getGraderRate(candidate, column.name),
    baseline: getGraderRate(baseline, column.name),
  }));
}

function getGraderRate(summary: EvalSummary | null, name: string): number | null {
  const graders = getAllGraders(summary).filter((grader) => grader.name === name);
  return getAverage(graders.map((grader) => grader.passRate));
}

export function makeJudgeRateRows(candidate: EvalSummary, baseline: EvalSummary | null): RateRow[] {
  const rows = CRITERIA.map((criterion) => ({
    name: criterion,
    candidate: getJudgeRate(candidate, criterion),
    baseline: getJudgeRate(baseline, criterion),
  }));
  return rows.filter((row) => row.candidate !== null || row.baseline !== null);
}

function getJudgeRate(summary: EvalSummary | null, criterion: string): number | null {
  const graders = getAllGraders(summary).filter((grader) => grader.criterion === criterion);
  const judged = sumNumbers(graders.map((grader) => grader.judged));
  const unanimous = sumNumbers(graders.map((grader) => grader.unanimous));
  return judged === 0 ? null : unanimous / judged;
}
