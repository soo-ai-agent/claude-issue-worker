import type { EvalCase } from "@/features/eval/types/eval-case";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";

export interface CaseDiff {
  evalCase: EvalCase;
  baselineCase: EvalCase | null;
  cells: MatrixCell[];
  regressedCount: number;
  improvedCount: number;
  passedGraderCount: number;
  graderCount: number;
  criterionAverage: number | null;
}
