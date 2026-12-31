import type { JSX } from "react";
import { MarkdownView } from "@/components/ui/markdown";
import { getColumnLabel, makeCellDetailText, makeCellText } from "@/features/eval/utils/cell";
import styles from "./case-drawer.module.css";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";

export function ChangedCells({ diff }: { diff: CaseDiff }): JSX.Element {
  const changedCells: MatrixCell[] = getChangedCells(diff);
  return (
    <section>
      <h4>바뀐 칸과 채점 근거</h4>
      {changedCells.length === 0 ? (
        <p className={styles.muted}>기준 결과와 달라진 칸이 없어요.</p>
      ) : (
        <ul className={styles.reasons}>
          {changedCells.map(
            (cell: MatrixCell): JSX.Element => (
              <ChangedCell key={`${cell.column.kind}:${cell.column.name}`} cell={cell} graders={diff.evalCase.graders} />
            ),
          )}
        </ul>
      )}
    </section>
  );
}

function getChangedCells(diff: CaseDiff): MatrixCell[] {
  return diff.cells.filter((cell: MatrixCell): boolean => cell.change === CellChange.REGRESSED || cell.change === CellChange.IMPROVED);
}

function ChangedCell({ cell, graders }: { cell: MatrixCell; graders: EvalGrader[] }): JSX.Element {
  const { column }: MatrixCell = cell;
  const label: string = getColumnLabel(column);
  const isGrader: boolean = column.kind === ColumnKind.GRADER;
  const grader: EvalGrader | undefined = isGrader ? graders.find((found: EvalGrader): boolean => found.name === column.name) : undefined;
  return (
    <li>
      <div className={styles.reasonHead}>
        {isGrader ? <code>{label}</code> : <strong>{label}</strong>}
        <span className={styles.chip} data-change={cell.change}>
          {makeCellDetailText(column, cell.baseline, cell.baselineRuns)} → {makeCellDetailText(column, cell.candidate, cell.runs)}
        </span>
      </div>
      {grader === undefined ? <p className={styles.muted}>이 평가 항목의 채점기 결과가 모여 나온 점수예요. 위 채점기의 근거를 보세요.</p> : <GraderReason grader={grader} />}
    </li>
  );
}

export function FailedGraders({ diff }: { diff: CaseDiff }): JSX.Element {
  const changedCells: MatrixCell[] = getChangedCells(diff);
  const changedGraderCells: MatrixCell[] = changedCells.filter((cell: MatrixCell): boolean => cell.column.kind === ColumnKind.GRADER);
  const changedNames: string[] = changedGraderCells.map((cell: MatrixCell): string => cell.column.name);
  const failedGraders: EvalGrader[] = diff.evalCase.graders.filter((grader: EvalGrader): boolean => grader.passRate < 1 && !changedNames.includes(grader.name));
  if (failedGraders.length === 0) {
    return <></>;
  }
  return (
    <section>
      <h4>통과하지 못한 채점기</h4>
      <ul className={styles.reasons}>
        {failedGraders.map(
          (grader: EvalGrader): JSX.Element => (
            <li key={grader.name}>
              <div className={styles.reasonHead}>
                <code>{grader.name}</code>
                <span className={styles.chip} data-failed="true">
                  {makePassText(grader)}
                </span>
              </div>
              <GraderReason grader={grader} />
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

function makePassText(grader: EvalGrader): string {
  const column = { kind: ColumnKind.GRADER, name: grader.name, criterion: grader.criterion };
  return makeCellText(column, grader.passRate, grader.runs);
}

function GraderReason({ grader }: { grader: EvalGrader }): JSX.Element {
  return (
    <>
      {grader.explanation === "" ? (
        <p className={styles.muted}>채점 모델이 남긴 근거가 없어요.</p>
      ) : (
        <div className={styles.reasonText}>
          <MarkdownView text={grader.explanation} compact />
        </div>
      )}
      {grader.rubric !== "" ? (
        <div className={styles.rubric}>
          <span className={styles.rubricLabel}>채점 기준</span>
          <MarkdownView text={grader.rubric} compact />
        </div>
      ) : (
        <></>
      )}
    </>
  );
}
