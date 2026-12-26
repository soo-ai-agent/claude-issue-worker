import type { MatrixColumn } from "@/features/eval/types/matrix-column";

/** 회귀가 몰린 열과 그 열에서 떨어진 칸 수입니다. */
export interface Hotspot {
  readonly column: MatrixColumn;
  readonly count: number;
}
