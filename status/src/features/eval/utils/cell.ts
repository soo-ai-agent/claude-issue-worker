import { getGrade } from "@/features/eval/utils/compare";
import { getCriterionLabel } from "@/features/eval/utils/eval";
import {
  CellChange,
  ColumnKind,
  Grade,
  type MatrixCell,
  type MatrixColumn,
} from "@/features/eval/types";

const GRADE_LABELS: Record<Grade, string> = {
  [Grade.STRONG]: "강함",
  [Grade.ADEQUATE]: "보통",
  [Grade.WEAK]: "약함",
};

export function getColumnLabel(column: MatrixColumn): string {
  return column.kind === ColumnKind.AXIS ? getCriterionLabel(column.name) : column.name;
}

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
  if (value === 0) {
    return "실패";
  }
  return `${Math.round(value * runs)}/${runs}`;
}

export function makeCellDetailText(
  column: MatrixColumn,
  value: number | null,
  runs: number,
): string {
  if (value === null) {
    return "없음";
  }
  if (column.kind === ColumnKind.AXIS) {
    return `${GRADE_LABELS[getGrade(value)]} ${Math.round(value * 100)}점`;
  }
  return makeCellText(column, value, runs);
}

export function makeCellTitle(cell: MatrixCell): string {
  const label = getColumnLabel(cell.column);
  const now = makeCellDetailText(cell.column, cell.now, cell.runs);
  if (cell.change === CellChange.NEW) {
    return `${label} · ${now} (기준 결과에 없던 칸)`;
  }
  if (cell.change === CellChange.SAME) {
    return `${label} · ${now}`;
  }
  const before = makeCellDetailText(cell.column, cell.before, cell.runs);
  return `${label} · 기준 ${before} → 후보 ${now}`;
}
