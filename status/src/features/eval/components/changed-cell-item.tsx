import type { JSX } from "react";

import { GraderReason } from "@/features/eval/components/grader-reason";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import { cellDetailText, columnLabelOf } from "@/features/eval/utils/cell";
import styles from "./case-drawer.module.css";

/** 기준 결과와 달라진 칸 하나와, 채점기 칸이면 그 채점 근거입니다. */
export function ChangedCellItem({ cell, grader }: { readonly cell: MatrixCell; readonly grader: EvalGrader | null }): JSX.Element {
  return (
    <li>
      <div className={styles.reasonHead}>
        {cell.column.kind === ColumnKind.GATE ? <code>{columnLabelOf(cell.column)}</code> : <strong>{columnLabelOf(cell.column)}</strong>}
        <span className={styles.chip} data-change={cell.change}>
          {cellDetailText(cell.column, cell.before, cell.runs)} → {cellDetailText(cell.column, cell.now, cell.runs)}
        </span>
      </div>
      {grader === null
        ? <p className={styles.muted}>이 평가 항목의 채점기 결과가 모여 나온 점수예요. 위 채점기의 근거를 보세요.</p>
        : <GraderReason grader={grader} />}
    </li>
  );
}
