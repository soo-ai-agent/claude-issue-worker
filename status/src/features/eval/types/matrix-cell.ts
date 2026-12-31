import type { CellChange } from "@/features/eval/types/cell-change";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";

export interface MatrixCell {
  column: MatrixColumn;
  candidate: number | null;
  baseline: number | null;
  change: CellChange;
  runs: number;
  baselineRuns: number;
}
