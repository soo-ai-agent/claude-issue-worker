import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import { gradeOf } from "@/features/eval/utils/compare";
import { GRADE_LABELS, criterionLabelOf } from "@/features/eval/utils/eval";

export function cellText(column: MatrixColumn, value: number | null, runs: number): string {
  if (value === null) {
    return "";
  }
  if (column.kind === ColumnKind.AXIS) {
    return gradeOf(value);
  }
  if (value === 1) {
    return "통과";
  }
  return value === 0 ? "실패" : `${Math.round(value * runs)}/${runs}`;
}

export function columnLabelOf(column: MatrixColumn): string {
  return column.kind === ColumnKind.AXIS ? criterionLabelOf(column.name) : column.name;
}

export function cellDetailText(column: MatrixColumn, value: number | null, runs: number): string {
  if (value === null) {
    return "없음";
  }
  return column.kind === ColumnKind.AXIS
    ? `${GRADE_LABELS[gradeOf(value)]} ${Math.round(value * 100)}점`
    : cellText(column, value, runs);
}

export function cellTitle(cell: MatrixCell): string {
  const now: string = cellDetailText(cell.column, cell.now, cell.runs);
  const label: string = columnLabelOf(cell.column);
  if (cell.change === CellChange.NEW) {
    return `${label} · ${now} (기준 결과에 없던 칸)`;
  }
  return cell.change === CellChange.SAME
    ? `${label} · ${now}`
    : `${label} · 기준 ${cellDetailText(cell.column, cell.before, cell.runs)} → 후보 ${now}`;
}
