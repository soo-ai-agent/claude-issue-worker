import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { RateRow } from "@/features/eval/types/rate-row";

export interface Comparison {
  comparableBaseline: EvalSummary | null;
  hasPartialResult: boolean;
  columns: MatrixColumn[];
  diffs: CaseDiff[];
  regressionCount: number;
  needsReview: boolean;
  regressedCaseNames: string[];
  canFix: boolean;
  candidateLabel: string;
  baselineLabel: string | null;
  axes: RateRow[];
  resultPaths: string[];
}
