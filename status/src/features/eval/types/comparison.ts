import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { RateRow } from "@/features/eval/types/rate-row";

export interface Comparison {
  readonly comparableBaseline: EvalSummary | null;
  readonly hasPartialResult: boolean;
  readonly columns: readonly MatrixColumn[];
  readonly diffs: readonly CaseDiff[];
  readonly regressionCount: number;
  readonly needsReview: boolean;
  readonly regressedCaseNames: readonly string[];
  readonly canFix: boolean;
  readonly candidateLabel: string;
  readonly baselineLabel: string | null;
  readonly axes: readonly RateRow[];
  readonly resultPaths: readonly string[];
}
