import type { ColumnKind } from "@/features/eval/types/column-kind";

export interface MatrixColumn {
  readonly kind: ColumnKind;
  readonly name: string;
  readonly criterion: string;
}
