import { GraderReason } from "@/features/eval/components/grader-reason";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import { makeCellDetailText, getColumnLabel } from "@/features/eval/utils/cell";
import styles from "./case-drawer.module.css";

export function ChangedCellItem({ cell, grader }: { cell: MatrixCell; grader: EvalGrader | null }) {
  return (
    <li>
      <div className={styles.reasonHead}>
        {cell.column.kind === ColumnKind.GATE ? (
          <code>{getColumnLabel(cell.column)}</code>
        ) : (
          <strong>{getColumnLabel(cell.column)}</strong>
        )}
        <span className={styles.chip} data-change={cell.change}>
          {makeCellDetailText(cell.column, cell.before, cell.runs)} →{" "}
          {makeCellDetailText(cell.column, cell.now, cell.runs)}
        </span>
      </div>
      {grader === null ? (
        <p className={styles.muted}>
          이 평가 항목의 채점기 결과가 모여 나온 점수예요. 위 채점기의 근거를 보세요.
        </p>
      ) : (
        <GraderReason grader={grader} />
      )}
    </li>
  );
}
