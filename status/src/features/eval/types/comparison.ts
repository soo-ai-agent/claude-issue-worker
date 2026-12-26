import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { RateRow } from "@/features/eval/types/rate-row";

export interface Comparison {
  readonly comparable: EvalSummary | null;
  readonly isBlocked: boolean;
  readonly columns: readonly MatrixColumn[];
  readonly diffs: readonly CaseDiff[];
  readonly regressions: number;
  readonly needsReview: boolean;
  readonly regressedNames: readonly string[];
  readonly canFix: boolean;
  readonly candidateLabel: string;
  readonly baselineLabel: string | null;
  readonly axes: readonly RateRow[];
  readonly sources: readonly string[];
}
