// 옆 창의 채점 근거. 기준과 달라진 칸과, 달라지지는 않았지만 통과하지 못한 채점기를 보인다
import { MarkdownView } from "@/components/ui/markdown";
import { getColumnLabel, makeCellDetailText, makeCellText } from "@/features/eval/utils/cell";
import styles from "./case-drawer.module.css";
import {
  type CaseDiff,
  CellChange,
  ColumnKind,
  type EvalGrader,
  type MatrixCell,
} from "@/features/eval/types";

export function ChangedCells({ diff }: { diff: CaseDiff }) {
  const changedCells = getChangedCells(diff);
  return (
    <section>
      <h4>바뀐 칸과 채점 근거</h4>
      {changedCells.length === 0 ? (
        <p className={styles.muted}>기준 결과와 달라진 칸이 없어요.</p>
      ) : (
        <ul className={styles.reasons}>
          {changedCells.map((cell) => (
            <ChangedCell
              key={`${cell.column.kind}:${cell.column.name}`}
              cell={cell}
              graders={diff.evalCase.graders}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function getChangedCells(diff: CaseDiff): MatrixCell[] {
  return diff.cells.filter(
    (cell) => cell.change === CellChange.REGRESSED || cell.change === CellChange.IMPROVED,
  );
}

function ChangedCell({ cell, graders }: { cell: MatrixCell; graders: EvalGrader[] }) {
  const { column } = cell;
  const label = getColumnLabel(column);
  const isGate = column.kind === ColumnKind.GATE;
  const grader = isGate ? graders.find((found) => found.name === column.name) : undefined;
  return (
    <li>
      <div className={styles.reasonHead}>
        {isGate ? <code>{label}</code> : <strong>{label}</strong>}
        <span className={styles.chip} data-change={cell.change}>
          {makeCellDetailText(column, cell.before, cell.runs)} →{" "}
          {makeCellDetailText(column, cell.now, cell.runs)}
        </span>
      </div>
      {grader === undefined ? (
        <p className={styles.muted}>
          이 평가 항목의 채점기 결과가 모여 나온 점수예요. 위 채점기의 근거를 보세요.
        </p>
      ) : (
        <GraderReason grader={grader} />
      )}
    </li>
  );
}

export function FailedGraders({ diff }: { diff: CaseDiff }) {
  // 바뀐 칸에 이미 나온 채점기는 뺀다
  const changedNames = getChangedCells(diff)
    .filter((cell) => cell.column.kind === ColumnKind.GATE)
    .map((cell) => cell.column.name);
  const failedGraders = diff.evalCase.graders.filter(
    (grader) => grader.passRate < 1 && !changedNames.includes(grader.name),
  );
  if (failedGraders.length === 0) {
    return null;
  }
  return (
    <section>
      <h4>통과하지 못한 채점기</h4>
      <ul className={styles.reasons}>
        {failedGraders.map((grader) => (
          <li key={grader.name}>
            <div className={styles.reasonHead}>
              <code>{grader.name}</code>
              <span className={styles.chip} data-failed="true">
                {makePassText(grader)}
              </span>
            </div>
            <GraderReason grader={grader} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// 예: 「실패」, 「2/3」
function makePassText(grader: EvalGrader): string {
  const column = { kind: ColumnKind.GATE, name: grader.name, criterion: grader.criterion };
  return makeCellText(column, grader.passRate, grader.runs);
}

function GraderReason({ grader }: { grader: EvalGrader }) {
  return (
    <>
      {grader.explanation === "" ? (
        <p className={styles.muted}>채점 모델이 남긴 근거가 없어요.</p>
      ) : (
        <div className={styles.reasonText}>
          <MarkdownView text={grader.explanation} compact />
        </div>
      )}
      {grader.rubric !== "" && (
        <div className={styles.rubric}>
          <span className={styles.rubricLabel}>채점 기준</span>
          <MarkdownView text={grader.rubric} compact />
        </div>
      )}
    </>
  );
}
