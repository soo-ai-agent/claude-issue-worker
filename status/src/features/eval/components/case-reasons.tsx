import type { JSX } from "react";
import { MarkdownView } from "@/components/ui/markdown";
import { getColumnLabel, makeCellDetailText, makePassText } from "@/features/eval/utils/cell";
import { getColumnKey } from "@/features/eval/utils/compare";
import styles from "./case-drawer.module.css";
import { type CaseDiff, CellChange, ColumnKind, type ComparedCell, type EvalGrader, type MatrixCell } from "@/features/eval/types";

export function ChangedCells({ diff }: { diff: CaseDiff }): JSX.Element {
  const changedCells: ComparedCell[] = getChangedCells(diff);
  return (
    <section>
      <h4>바뀐 칸과 채점 근거</h4>
      {changedCells.length === 0 ? (
        <p className={styles.muted}>기준 결과와 달라진 칸이 없어요.</p>
      ) : (
        <ul className={styles.reasons}>
          {changedCells.map(
            (cell: ComparedCell): JSX.Element => (
              <ChangedCell key={getColumnKey(cell.column)} cell={cell} graders={diff.evalCase.graders} />
            ),
          )}
        </ul>
      )}
    </section>
  );
}

function getChangedCells(diff: CaseDiff): ComparedCell[] {
  return diff.cells.filter((cell: MatrixCell): cell is ComparedCell => cell.change === CellChange.REGRESSED || cell.change === CellChange.IMPROVED);
}

function ChangedCell({ cell, graders }: { cell: ComparedCell; graders: EvalGrader[] }): JSX.Element {
  const { column }: ComparedCell = cell;
  const label: string = getColumnLabel(column);
  const isGrader: boolean = column.kind === ColumnKind.GRADER;
  const grader: EvalGrader | undefined = graders.find((found: EvalGrader): boolean => isGrader && found.name === column.name);
  return (
    <li>
      <div className={styles.reasonHead}>
        {isGrader ? <code>{label}</code> : <strong>{label}</strong>}
        <span className={styles.chip} data-change={cell.change}>
          {makeCellDetailText(column.kind, cell.baseline)} → {makeCellDetailText(column.kind, cell.candidate)}
        </span>
      </div>
      {grader === undefined ? <p className={styles.muted}>이 평가 항목의 채점기 결과가 모여 나온 점수예요. 위 채점기의 근거를 보세요.</p> : <GraderReason grader={grader} />}
    </li>
  );
}

export function FailedGraders({ diff }: { diff: CaseDiff }): JSX.Element {
  const changedCells: ComparedCell[] = getChangedCells(diff);
  const changedGraderCells: ComparedCell[] = changedCells.filter((cell: ComparedCell): boolean => cell.column.kind === ColumnKind.GRADER);
  const changedNames: string[] = changedGraderCells.map((cell: ComparedCell): string => cell.column.name);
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
                  {makePassText({ value: grader.passRate, runs: grader.runs })}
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
