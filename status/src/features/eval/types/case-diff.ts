import type { EvalCase } from "@/features/eval/types/eval-case";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";

export interface CaseDiff {
  evalCase: EvalCase;
  before: EvalCase | null;
  cells: MatrixCell[];
  regressedCount: number;
  improvedCount: number;
  gatesPassed: number;
  gatesTotal: number;
  axisMean: number | null;
}
