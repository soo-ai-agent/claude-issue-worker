import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import { makeCellText, makeCellTitle } from "@/features/eval/utils/cell";
import styles from "./case-matrix.module.css";

const CHANGE_MARKS: Record<CellChange, string> = {
  [CellChange.REGRESSED]: "▼",
  [CellChange.IMPROVED]: "▲",
  [CellChange.SAME]: "",
  [CellChange.NEW]: "",
};

export function CaseMatrixCell({ cell }: { cell: MatrixCell }) {
  const text = makeCellText(cell.column, cell.now, cell.runs);
  return (
    <td
      className={styles.cell}
      data-change={cell.change}
      data-value={cell.column.kind === ColumnKind.GATE ? cell.now : undefined}
      title={text === "" ? undefined : makeCellTitle(cell)}
    >
      {text === "" ? (
        <span className={styles.none} aria-label="없음">
          ·
        </span>
      ) : (
        <>
          {text}
          <span className={styles.mark}>{CHANGE_MARKS[cell.change]}</span>
        </>
      )}
    </td>
  );
}
