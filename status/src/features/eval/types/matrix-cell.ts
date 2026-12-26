import type { CellChange } from "@/features/eval/types/cell-change";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";

export interface MatrixCell {
  readonly column: MatrixColumn;
  readonly now: number | null;
  readonly before: number | null;
  readonly change: CellChange;
  readonly runs: number;
}
