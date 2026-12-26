import type { Comparison } from "@/features/eval/types/comparison";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { Criterion } from "@/features/eval/types/criterion";
import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalSource } from "@/features/eval/types/eval-source";
import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { RateRow } from "@/features/eval/types/rate-row";
import { CRITERIA, columnsOf, criterionScoreOf, diffCases, isSameCondition, regressionCount } from "@/features/eval/utils/compare";
import { resultPathOf, sourceLabelOf } from "@/features/eval/utils/source";

/**
 * 후보 결과를 기준 결과와 견줍니다.
 * 조건이 다르거나 한쪽이 막음(일부만 돎)이면 차이가 스킬 탓인지 알 수 없어, 칸의 회귀를 세지 않아요.
 */
export function comparisonOf(skill: string, candidate: EvalSummary, candidateSource: EvalSource, baseline: EvalSummary | null, baselineSource: EvalSource | null): Comparison {
  const isBlocked: boolean = candidate.partial || baseline?.partial === true;
  const comparable: EvalSummary | null = baseline !== null && !isBlocked && isSameCondition(candidate, baseline) ? baseline : null;
  const columns: MatrixColumn[] = columnsOf(candidate, comparable);
  const diffs: CaseDiff[] = diffCases(candidate, comparable, columns);
  const regressions: number = regressionCount(diffs);
  const axes: RateRow[] = CRITERIA
    .map((criterion: Criterion): RateRow => ({
      name: criterion,
      now: criterionScoreOf(candidate, criterion),
      before: comparable === null ? null : criterionScoreOf(comparable, criterion),
    }))
    .filter((row: RateRow): boolean => row.now !== null || row.before !== null);
  return {
    comparable: comparable,
    isBlocked: isBlocked,
    columns: columns,
    diffs: diffs,
    regressions: regressions,
    needsReview: regressions > 0 || candidate.partial,
    regressedNames: diffs.filter((diff: CaseDiff): boolean => diff.regressed > 0).map((diff: CaseDiff): string => diff.evalCase.name),
    canFix: candidateSource.kind === EvalSourceKind.LATEST && candidate.cases.some((evalCase: EvalCase): boolean => evalCase.failures.length > 0),
    candidateLabel: sourceLabelOf(candidateSource, candidate.sha),
    baselineLabel: baseline === null || baselineSource === null ? null : sourceLabelOf(baselineSource, baseline.sha),
    axes: axes,
    sources: [
      resultPathOf(skill, candidateSource),
      ...(baselineSource === null ? [] : [resultPathOf(skill, baselineSource)]),
      `results/${skill}/history.json`,
      `results/${skill}/pr/`,
    ],
  };
}
