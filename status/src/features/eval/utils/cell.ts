import { getGrade } from "@/features/eval/utils/compare";
import { GRADE_LABELS, getCriterionLabel } from "@/features/eval/utils/eval";
import { CellChange, ColumnKind, type MatrixCell, type MatrixColumn } from "@/features/eval/types";

export function makeCellText(column: MatrixColumn, value: number | null, runs: number): string {
  if (value === null) {
    return "";
  }
  if (column.kind === ColumnKind.AXIS) {
    return getGrade(value);
  }
  if (value === 1) {
    return "통과";
  }
  return value === 0 ? "실패" : `${Math.round(value * runs)}/${runs}`;
}

export function getColumnLabel(column: MatrixColumn): string {
  return column.kind === ColumnKind.AXIS ? getCriterionLabel(column.name) : column.name;
}

export function makeCellDetailText(
  column: MatrixColumn,
  value: number | null,
  runs: number,
): string {
  if (value === null) {
    return "없음";
  }
  return column.kind === ColumnKind.AXIS
    ? `${GRADE_LABELS[getGrade(value)]} ${Math.round(value * 100)}점`
    : makeCellText(column, value, runs);
}

export function makeCellTitle(cell: MatrixCell): string {
  const now = makeCellDetailText(cell.column, cell.now, cell.runs);
  const label = getColumnLabel(cell.column);
  if (cell.change === CellChange.NEW) {
    return `${label} · ${now} (기준 결과에 없던 칸)`;
  }
  return cell.change === CellChange.SAME
    ? `${label} · ${now}`
    : `${label} · 기준 ${makeCellDetailText(cell.column, cell.before, cell.runs)} → 후보 ${now}`;
}
