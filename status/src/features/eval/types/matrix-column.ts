import type { ColumnKind } from "@/features/eval/types/column-kind";

export interface MatrixColumn {
  readonly kind: ColumnKind;
  // 채점기 이름이나 기준 이름
  readonly name: string;
  readonly criterion: string;
}
