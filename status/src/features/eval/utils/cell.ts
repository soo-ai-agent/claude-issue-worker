import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import { gradeOf } from "@/features/eval/utils/compare";
import { GRADE_LABELS, criterionLabelOf } from "@/features/eval/utils/eval";

/** 칸 하나의 값입니다. 채점기는 통과, 실패, 회차가 여럿이면 통과한 회차 수, 기준은 등급입니다. 칸이 없으면 빈 글입니다. */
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

/** 칸 값을 풀어 쓴 글입니다. 기준은 등급 이름과 점수(약함 25점), 채점기는 칸과 같은 글입니다. 칸이 없으면 "없음"입니다. */
export function cellDetailText(column: MatrixColumn, value: number | null, runs: number): string {
  if (value === null) {
    return "없음";
  }
  return column.kind === ColumnKind.AXIS
    ? `${GRADE_LABELS[gradeOf(value)]} ${Math.round(value * 100)}점`
    : cellText(column, value, runs);
}

/** 칸에 마우스를 올리면 보이는 글입니다. 바뀐 칸은 기준 결과의 값도 적습니다. */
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
