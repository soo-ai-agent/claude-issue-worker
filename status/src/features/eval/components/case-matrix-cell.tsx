import type { JSX } from "react";

import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import { cellText, cellTitle } from "@/features/eval/utils/cell";
import styles from "./case-matrix.module.css";

// 색만으로 바뀐 칸을 가르지 않게 표시도 붙인다
const CHANGE_MARKS: Readonly<Record<CellChange, string>> = {
  [CellChange.REGRESSED]: "▼",
  [CellChange.IMPROVED]: "▲",
  [CellChange.SAME]: "",
  [CellChange.NEW]: "",
};

/** 사례 하나를 채점기나 평가 항목 하나로 매긴 칸입니다. */
export function CaseMatrixCell({ cell }: { readonly cell: MatrixCell }): JSX.Element {
  const text: string = cellText(cell.column, cell.now, cell.runs);
  return (
    <td className={styles.cell} data-change={cell.change} data-value={cell.column.kind === ColumnKind.GATE ? cell.now : undefined} title={text === "" ? undefined : cellTitle(cell)}>
      {text === "" ? <span className={styles.none} aria-label="없음">·</span> : <>{text}<span className={styles.mark}>{CHANGE_MARKS[cell.change]}</span></>}
    </td>
  );
}
