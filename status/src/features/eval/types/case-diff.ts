import type { EvalCase } from "@/features/eval/types/eval-case";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";

export interface CaseDiff {
  readonly evalCase: EvalCase;
  readonly before: EvalCase | null;
  readonly cells: readonly MatrixCell[];
  readonly regressed: number;
  readonly improved: number;
  readonly gatesPassed: number;
  readonly gatesTotal: number;
  readonly axisMean: number | null;
}
