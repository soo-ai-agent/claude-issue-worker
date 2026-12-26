import type { Comparison } from "@/features/eval/types/comparison";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { Criterion } from "@/features/eval/types/criterion";
import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalSource } from "@/features/eval/types/eval-source";
import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { RateRow } from "@/features/eval/types/rate-row";
import { CRITERIA, makeColumns, getCriterionScore, compareCases, isSameCondition, countRegressions } from "@/features/eval/utils/compare";
import { getResultPath, getSourceLabel } from "@/features/eval/utils/source";

export function makeComparison(skill: string, candidate: EvalSummary, candidateSource: EvalSource, baseline: EvalSummary | null, baselineSource: EvalSource | null): Comparison {
  const hasPartialResult: boolean = candidate.partial || baseline?.partial === true;
  const comparableBaseline: EvalSummary | null = baseline !== null && !hasPartialResult && isSameCondition(candidate, baseline) ? baseline : null;
  const columns: MatrixColumn[] = makeColumns(candidate, comparableBaseline);
  const diffs: CaseDiff[] = compareCases(candidate, comparableBaseline, columns);
  const regressionCount: number = countRegressions(diffs);
  const axes: RateRow[] = CRITERIA
    .map((criterion: Criterion): RateRow => ({
      name: criterion,
      now: getCriterionScore(candidate.criteria, criterion),
      before: comparableBaseline === null ? null : getCriterionScore(comparableBaseline.criteria, criterion),
    }))
    .filter((row: RateRow): boolean => row.now !== null || row.before !== null);
  return {
    comparableBaseline: comparableBaseline,
    hasPartialResult: hasPartialResult,
    columns: columns,
    diffs: diffs,
    regressionCount: regressionCount,
    needsReview: regressionCount > 0 || candidate.partial,
    regressedCaseNames: diffs.filter((diff: CaseDiff): boolean => diff.regressedCount > 0).map((diff: CaseDiff): string => diff.evalCase.name),
    canFix: candidateSource.kind === EvalSourceKind.LATEST && candidate.cases.some((evalCase: EvalCase): boolean => evalCase.failures.length > 0),
    candidateLabel: getSourceLabel(candidateSource, candidate.sha),
    baselineLabel: baseline === null || baselineSource === null ? null : getSourceLabel(baselineSource, baseline.sha),
    axes: axes,
    resultPaths: [
      getResultPath(skill, candidateSource),
      ...(baselineSource === null ? [] : [getResultPath(skill, baselineSource)]),
      `results/${skill}/history.json`,
      `results/${skill}/pr/`,
    ],
  };
}
