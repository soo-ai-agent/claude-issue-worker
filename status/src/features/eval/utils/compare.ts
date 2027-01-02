import { CaseFilter, CellChange, ColumnKind, ComparisonKind, Criterion, Grade } from "@/features/eval/types";
import type {
  CaseDiff,
  CellScore,
  ComparedCell,
  Comparison,
  CriterionScores,
  EvalCase,
  EvalGrader,
  EvalResult,
  EvalScores,
  EvalSummary,
  MatrixCell,
  MatrixColumn,
  RateRow,
} from "@/features/eval/types";
import { CRITERION_LABELS } from "@/features/eval/utils/eval";

export const CRITERIA: Criterion[] = [Criterion.DETECT, Criterion.FALSE_POSITIVE, Criterion.EVIDENCE];

export const NO_SCORES: EvalScores = { cases: [], criteria: {}, metrics: {} };

export const ROUNDING_ERROR: number = 1e-9;
const STRONG_FROM: number = 0.8;
const ADEQUATE_FROM: number = 0.5;
const GRADE_RANK: Record<Grade, number> = {
  [Grade.WEAK]: 0,
  [Grade.ADEQUATE]: 1,
  [Grade.STRONG]: 2,
};

export function getGrade(score: number): Grade {
  if (score >= STRONG_FROM) {
    return Grade.STRONG;
  }
  return score >= ADEQUATE_FROM ? Grade.ADEQUATE : Grade.WEAK;
}

export function getAverage(values: readonly number[]): number {
  return sumNumbers(values) / values.length;
}

function sumNumbers(values: readonly number[]): number {
  return values.reduce((sum: number, value: number): number => sum + value, 0);
}

export function makeComparison(candidate: EvalSummary, baseline: EvalResult | null): Comparison {
  if (baseline === null) {
    return { kind: ComparisonKind.NO_BASELINE };
  }
  if (candidate.isPartial || baseline.summary.isPartial) {
    return { kind: ComparisonKind.PARTIAL, baseline };
  }
  const isComparable: boolean = isSameCondition(candidate, baseline.summary);
  return { kind: isComparable ? ComparisonKind.COMPARED : ComparisonKind.OTHER_CONDITION, baseline };
}

// 엔진(eval/compare/report.ts)과 규칙이 다르면 PR 에서 견주지 않은 결과를 화면만 견준다
function isSameCondition(candidate: EvalSummary, baseline: EvalSummary): boolean {
  return candidate.model === baseline.model && candidate.judgeModel === baseline.judgeModel && candidate.runs === baseline.runs;
}

export function makeColumns(candidate: EvalScores, baseline: EvalScores): MatrixColumn[] {
  const graders: EvalGrader[] = [...getAllGraders(candidate.cases), ...getAllGraders(baseline.cases)];
  const scoredCriteria: Criterion[] = CRITERIA.filter((criterion: Criterion): boolean => criterion in candidate.criteria || criterion in baseline.criteria);
  const criterionColumns: MatrixColumn[] = scoredCriteria.map((criterion: Criterion): MatrixColumn => ({ kind: ColumnKind.CRITERION, name: criterion }));
  return [...makeGraderColumns(graders), ...criterionColumns];
}

function getAllGraders(cases: readonly EvalCase[]): EvalGrader[] {
  return cases.flatMap((evalCase: EvalCase): EvalGrader[] => evalCase.graders);
}

function makeGraderColumns(graders: readonly EvalGrader[]): MatrixColumn[] {
  const sortedGraders: EvalGrader[] = graders.toSorted((left: EvalGrader, right: EvalGrader): number => {
    const orderGap: number = getCriterionOrder(left.criterion) - getCriterionOrder(right.criterion);
    return orderGap === 0 ? left.name.localeCompare(right.name) : orderGap;
  });
  const names: Set<string> = new Set(sortedGraders.map((grader: EvalGrader): string => grader.name));
  return [...names].map((name: string): MatrixColumn => ({ kind: ColumnKind.GRADER, name }));
}

function getCriterionOrder(name: string): number {
  const index: number = CRITERIA.findIndex((criterion: Criterion): boolean => criterion === name);
  return index === -1 ? CRITERIA.length : index;
}

type CaseScores = Pick<EvalCase, "graders" | "criteria" | "output">;

const NO_CASE: CaseScores = { graders: [], criteria: {}, output: "" };

export function compareCases(candidate: EvalScores, baseline: EvalScores, columns: readonly MatrixColumn[]): CaseDiff[] {
  return candidate.cases.map((evalCase: EvalCase): CaseDiff => {
    const baselineCase: CaseScores = baseline.cases.find((found: EvalCase): boolean => found.name === evalCase.name) ?? NO_CASE;
    const cells: MatrixCell[] = compareCells(columns, evalCase, baselineCase);
    return {
      evalCase,
      isNewCase: baselineCase === NO_CASE,
      baselineOutput: baselineCase.output,
      cells,
      regressedCount: cells.filter((cell: MatrixCell): boolean => cell.change === CellChange.REGRESSED).length,
      improvedCount: cells.filter((cell: MatrixCell): boolean => cell.change === CellChange.IMPROVED).length,
      passedGraderCount: evalCase.graders.filter((grader: EvalGrader): boolean => grader.passRate === 1).length,
    };
  });
}

function compareCells(columns: readonly MatrixColumn[], candidateCase: CaseScores, baselineCase: CaseScores): MatrixCell[] {
  const candidateScores: Map<string, CellScore> = readCellScores(candidateCase);
  const baselineScores: Map<string, CellScore> = readCellScores(baselineCase);
  return columns.map((column: MatrixColumn): MatrixCell => {
    const candidate: CellScore | undefined = candidateScores.get(getColumnKey(column));
    if (candidate === undefined) {
      return { change: CellChange.EMPTY, column };
    }
    const baseline: CellScore | undefined = baselineScores.get(getColumnKey(column));
    if (baseline === undefined) {
      return { change: CellChange.NEW, column, candidate };
    }
    return { change: getScoreChange(column.kind, candidate.value, baseline.value), column, candidate, baseline };
  });
}

function readCellScores({ graders, criteria }: CaseScores): Map<string, CellScore> {
  const scores: Map<string, CellScore> = new Map<string, CellScore>();
  for (const { name, passRate, runs } of graders) {
    scores.set(getColumnKey({ kind: ColumnKind.GRADER, name }), { value: passRate, runs });
  }
  for (const [name, value] of Object.entries(criteria)) {
    scores.set(getColumnKey({ kind: ColumnKind.CRITERION, name }), { value, runs: 0 });
  }
  return scores;
}

interface ColumnIdentity {
  kind: ColumnKind;
  name: string;
}

export function getColumnKey({ kind, name }: ColumnIdentity): string {
  return `${kind}:${name}`;
}

function getScoreChange(kind: ColumnKind, candidate: number, baseline: number): ComparedCell["change"] {
  const gradeDifference: number = GRADE_RANK[getGrade(candidate)] - GRADE_RANK[getGrade(baseline)];
  const difference: number = kind === ColumnKind.CRITERION ? gradeDifference : candidate - baseline;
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
      return diffs.filter((diff: CaseDiff): boolean => !diff.evalCase.isAllPassed);
  }
}

export interface Hotspot {
  column: MatrixColumn;
  count: number;
}

export function getRegressionHotspots(diffs: readonly CaseDiff[]): Hotspot[] {
  const cells: MatrixCell[] = diffs.flatMap((diff: CaseDiff): MatrixCell[] => diff.cells);
  const regressedCells: MatrixCell[] = cells.filter((cell: MatrixCell): boolean => cell.change === CellChange.REGRESSED);
  const cellsByColumn: Map<string, MatrixCell[]> = Map.groupBy(regressedCells, (cell: MatrixCell): string => getColumnKey(cell.column));
  const hotspots: Hotspot[] = [...cellsByColumn.values()].map((columnCells: MatrixCell[]): Hotspot => ({ column: columnCells[0].column, count: columnCells.length }));
  return hotspots.sort((left: Hotspot, right: Hotspot): number => right.count - left.count);
}

export function makeGraderRateRows(candidate: EvalScores, baseline: EvalScores, columns: readonly MatrixColumn[]): RateRow[] {
  const graderColumns: MatrixColumn[] = columns.filter((column: MatrixColumn): boolean => column.kind === ColumnKind.GRADER);
  const candidateRates: Map<string, number> = getGraderRates(candidate.cases);
  const baselineRates: Map<string, number> = getGraderRates(baseline.cases);
  return graderColumns.map(({ name }: MatrixColumn): RateRow => ({ key: name, label: name, candidate: candidateRates.get(name), baseline: baselineRates.get(name) }));
}

function getGraderRates(cases: readonly EvalCase[]): Map<string, number> {
  const gradersByName: Map<string, EvalGrader[]> = Map.groupBy(getAllGraders(cases), (grader: EvalGrader): string => grader.name);
  const rates: Map<string, number> = new Map<string, number>();
  for (const [name, graders] of gradersByName) {
    rates.set(name, getAverage(graders.map((grader: EvalGrader): number => grader.passRate)));
  }
  return rates;
}

export function makeJudgeRateRows(candidate: EvalScores, baseline: EvalScores): RateRow[] {
  return makeCriterionRows(getJudgeRates(candidate.cases), getJudgeRates(baseline.cases));
}

function getJudgeRates(cases: readonly EvalCase[]): CriterionScores {
  const judgedGraders: EvalGrader[] = getAllGraders(cases).filter((grader: EvalGrader): boolean => grader.judged > 0);
  const rates: CriterionScores = {};
  for (const criterion of CRITERIA) {
    const graders: EvalGrader[] = judgedGraders.filter((grader: EvalGrader): boolean => grader.criterion === criterion);
    if (graders.length > 0) {
      const judged: number = sumNumbers(graders.map((grader: EvalGrader): number => grader.judged));
      const unanimous: number = sumNumbers(graders.map((grader: EvalGrader): number => grader.unanimous));
      rates[criterion] = unanimous / judged;
    }
  }
  return rates;
}

export function makeCriterionRows(candidate: CriterionScores, baseline: CriterionScores): RateRow[] {
  const scoredCriteria: Criterion[] = CRITERIA.filter((criterion: Criterion): boolean => criterion in candidate || criterion in baseline);
  return scoredCriteria.map((criterion: Criterion): RateRow => ({ key: criterion, label: CRITERION_LABELS[criterion], candidate: candidate[criterion], baseline: baseline[criterion] }));
}
