import {
  CRITERIA,
  makeColumns,
  getCriterionScore,
  compareCases,
  isSameCondition,
  countRegressions,
} from "@/features/eval/utils/compare";
import { getResultPath, getSourceLabel } from "@/features/eval/utils/source";
import {
  type Comparison,
  type EvalSource,
  EvalSourceKind,
  type EvalSummary,
  type RateRow,
} from "@/features/eval/types";

export function makeComparison(
  skill: string,
  candidate: EvalSummary,
  candidateSource: EvalSource,
  baseline: EvalSummary | null,
  baselineSource: EvalSource | null,
): Comparison {
  const hasPartialResult = candidate.partial || baseline?.partial === true;
  const comparableBaseline =
    baseline !== null && !hasPartialResult && isSameCondition(candidate, baseline)
      ? baseline
      : null;
  const columns = makeColumns(candidate, comparableBaseline);
  const diffs = compareCases(candidate, comparableBaseline, columns);
  const regressionCount = countRegressions(diffs);
  const axes = CRITERIA.map((criterion): RateRow => ({
    name: criterion,
    now: getCriterionScore(candidate.criteria, criterion),
    before:
      comparableBaseline === null
        ? null
        : getCriterionScore(comparableBaseline.criteria, criterion),
  })).filter((row) => row.now !== null || row.before !== null);
  return {
    comparableBaseline,
    hasPartialResult,
    columns,
    diffs,
    regressionCount,
    needsReview: regressionCount > 0 || candidate.partial,
    regressedCaseNames: diffs
      .filter((diff) => diff.regressedCount > 0)
      .map((diff) => diff.evalCase.name),
    canFix:
      candidateSource.kind === EvalSourceKind.LATEST &&
      candidate.cases.some((evalCase) => evalCase.failures.length > 0),
    candidateLabel: getSourceLabel(candidateSource, candidate.sha),
    baselineLabel:
      baseline === null || baselineSource === null
        ? null
        : getSourceLabel(baselineSource, baseline.sha),
    axes,
    resultPaths: [
      getResultPath(skill, candidateSource),
      ...(baselineSource === null ? [] : [getResultPath(skill, baselineSource)]),
      `results/${skill}/history.json`,
      `results/${skill}/pr/`,
    ],
  };
}
