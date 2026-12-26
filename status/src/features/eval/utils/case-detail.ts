import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";

function isChanged(cell: MatrixCell): boolean {
  return cell.change === CellChange.REGRESSED || cell.change === CellChange.IMPROVED;
}

export function getCellsByKind(diff: CaseDiff, kind: ColumnKind): MatrixCell[] {
  return diff.cells.filter((cell: MatrixCell): boolean => cell.column.kind === kind && cell.now !== null);
}

export function getChangedCells(diff: CaseDiff): MatrixCell[] {
  return diff.cells.filter(isChanged);
}

export function findCellGrader(diff: CaseDiff, cell: MatrixCell): EvalGrader | null {
  if (cell.column.kind !== ColumnKind.GATE) {
    return null;
  }
  return diff.evalCase.graders.find((grader: EvalGrader): boolean => grader.name === cell.column.name) ?? null;
}

export function getFailedGraders(diff: CaseDiff): EvalGrader[] {
  const changedNames: Set<string> = new Set(
    diff.cells
      .filter((cell: MatrixCell): boolean => cell.column.kind === ColumnKind.GATE && isChanged(cell))
      .map((cell: MatrixCell): string => cell.column.name),
  );
  return diff.evalCase.graders.filter((grader: EvalGrader): boolean => grader.passRate < 1 && !changedNames.has(grader.name));
}

export function getRunsBefore(diff: CaseDiff, cell: MatrixCell): number {
  return diff.before?.graders.find((grader: EvalGrader): boolean => grader.name === cell.column.name)?.runs ?? cell.runs;
}
