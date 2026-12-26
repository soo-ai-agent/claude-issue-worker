import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";

function isChanged(cell: MatrixCell): boolean {
  return cell.change === CellChange.REGRESSED || cell.change === CellChange.IMPROVED;
}

/** 사례에서 값이 있는 채점기 칸(GATE)이나 평가 항목 칸(AXIS)입니다. */
export function cellsOfKind(diff: CaseDiff, kind: ColumnKind): MatrixCell[] {
  return diff.cells.filter((cell: MatrixCell): boolean => cell.column.kind === kind && cell.now !== null);
}

/** 기준 결과보다 떨어지거나 오른 칸입니다. */
export function changedCellsOf(diff: CaseDiff): MatrixCell[] {
  return diff.cells.filter(isChanged);
}

/** 칸이 채점기 칸이면 그 채점기입니다. 평가 항목 칸이거나 찾지 못하면 null 이에요. */
export function graderOfCell(diff: CaseDiff, cell: MatrixCell): EvalGrader | null {
  if (cell.column.kind !== ColumnKind.GATE) {
    return null;
  }
  return diff.evalCase.graders.find((grader: EvalGrader): boolean => grader.name === cell.column.name) ?? null;
}

/** 바뀌지 않았지만 지금 통과하지 못한 채점기입니다. 바뀐 채점기는 「바뀐 칸」에 이미 나와 뺍니다. */
export function failedGradersOf(diff: CaseDiff): EvalGrader[] {
  const changedNames: Set<string> = new Set(
    diff.cells
      .filter((cell: MatrixCell): boolean => cell.column.kind === ColumnKind.GATE && isChanged(cell))
      .map((cell: MatrixCell): string => cell.column.name),
  );
  return diff.evalCase.graders.filter((grader: EvalGrader): boolean => grader.passRate < 1 && !changedNames.has(grader.name));
}

/** 기준 결과에서 그 칸의 채점기가 돈 횟수입니다. 기준에 없으면 후보의 횟수예요. */
export function runsBeforeOf(diff: CaseDiff, cell: MatrixCell): number {
  return diff.before?.graders.find((grader: EvalGrader): boolean => grader.name === cell.column.name)?.runs ?? cell.runs;
}
