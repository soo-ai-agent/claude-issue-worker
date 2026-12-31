import { getGrade } from "@/features/eval/utils/compare";
import { getCriterionLabel } from "@/features/eval/utils/eval";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import { Grade } from "@/features/eval/types/grade";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";

const GRADE_LABELS: Record<Grade, string> = {
  [Grade.STRONG]: "강함",
  [Grade.ADEQUATE]: "보통",
  [Grade.WEAK]: "약함",
};

export function getColumnLabel(column: MatrixColumn): string {
  return column.kind === ColumnKind.CRITERION ? getCriterionLabel(column.name) : column.name;
}

export function makeCellText(column: MatrixColumn, value: number | null, runs: number): string {
  if (value === null) {
    return "";
  }
  if (column.kind === ColumnKind.CRITERION) {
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

export function makeCellDetailText(column: MatrixColumn, value: number | null, runs: number): string {
  if (value === null) {
    return "없음";
  }
  if (column.kind === ColumnKind.CRITERION) {
    return `${GRADE_LABELS[getGrade(value)]} ${Math.round(value * 100)}점`;
  }
  return makeCellText(column, value, runs);
}

export function makeCellTitle(cell: MatrixCell): string {
  const label: string = getColumnLabel(cell.column);
  const candidate: string = makeCellDetailText(cell.column, cell.candidate, cell.runs);
  if (cell.change === CellChange.NEW) {
    return `${label} · ${candidate} (기준 결과에 없던 칸)`;
  }
  if (cell.change === CellChange.SAME) {
    return `${label} · ${candidate}`;
  }
  const baseline: string = makeCellDetailText(cell.column, cell.baseline, cell.baselineRuns);
  return `${label} · 기준 ${baseline} → 후보 ${candidate}`;
}
