import type { MatrixColumn } from "@/features/eval/types/matrix-column";

export interface Hotspot {
  readonly column: MatrixColumn;
  readonly count: number;
}
