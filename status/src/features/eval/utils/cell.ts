import { getGrade } from "@/features/eval/utils/compare";
import { CRITERION_LABELS } from "@/features/eval/utils/eval";
import { CellChange, ColumnKind, Grade, type CellScore, type FilledCell, type MatrixColumn } from "@/features/eval/types";

const GRADE_LABELS: Record<Grade, string> = {
  [Grade.STRONG]: "강함",
  [Grade.ADEQUATE]: "보통",
  [Grade.WEAK]: "약함",
};

export function getColumnLabel(column: MatrixColumn): string {
  return column.kind === ColumnKind.CRITERION ? CRITERION_LABELS[column.name] : column.name;
}

export function makeCellText(kind: ColumnKind, score: CellScore): string {
  return kind === ColumnKind.CRITERION ? getGrade(score.value) : makePassText(score);
}

export function makePassText({ value, runs }: CellScore): string {
  if (value === 1) {
    return "통과";
  }
  if (value === 0) {
    return "실패";
  }
  return `${Math.round(value * runs)}/${runs}`;
}

export function makeCellDetailText(kind: ColumnKind, score: CellScore): string {
  if (kind === ColumnKind.CRITERION) {
    return `${GRADE_LABELS[getGrade(score.value)]} ${Math.round(score.value * 100)}점`;
  }
  return makePassText(score);
}

export function makeCellTitle(cell: FilledCell): string {
  const label: string = getColumnLabel(cell.column);
  const candidate: string = makeCellDetailText(cell.column.kind, cell.candidate);
  if (cell.change === CellChange.NEW) {
    return `${label} · ${candidate} (기준 결과에 없던 칸)`;
  }
  if (cell.change === CellChange.SAME) {
    return `${label} · ${candidate}`;
  }
  const baseline: string = makeCellDetailText(cell.column.kind, cell.baseline);
  return `${label} · 기준 ${baseline} → 후보 ${candidate}`;
}
