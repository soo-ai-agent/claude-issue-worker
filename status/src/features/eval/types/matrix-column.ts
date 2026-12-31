import type { ColumnKind } from "@/features/eval/types/column-kind";

export interface MatrixColumn {
  kind: ColumnKind;
  name: string;
  criterion: string;
}
