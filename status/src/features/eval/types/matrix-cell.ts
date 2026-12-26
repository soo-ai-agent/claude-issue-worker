import type { CellChange } from "@/features/eval/types/cell-change";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";

export interface MatrixCell {
  readonly column: MatrixColumn;
  // 채점기는 통과율, 기준은 점수. 둘 다 0~1 이고 그 사례에 없는 칸이면 null
  readonly now: number | null;
  readonly before: number | null;
  readonly change: CellChange;
  readonly runs: number;
}
