import type { JSX } from "react";

import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { ColumnKind } from "@/features/eval/types/column-kind";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import { getCellsByKind, getRunsBefore } from "@/features/eval/utils/case-detail";
import { makeCellDetailText, makeCellTitle, getColumnLabel } from "@/features/eval/utils/cell";
import styles from "./case-drawer.module.css";

export function CaseCellList({ title, diff, kind }: { readonly title: string; readonly diff: CaseDiff; readonly kind: ColumnKind }): JSX.Element {
  return (
    <div>
      <h4>{title}</h4>
      <ul className={styles.cells}>
        {getCellsByKind(diff, kind).map((cell: MatrixCell): JSX.Element => (
          <li key={cell.column.name} data-change={cell.change} data-kind={cell.column.kind} title={makeCellTitle(cell)}>
            <span className={styles.cellName}>{getColumnLabel(cell.column)}</span>
            <span className={styles.cellValues}>
              {cell.before === null ? "-" : makeCellDetailText(cell.column, cell.before, getRunsBefore(diff, cell))}
              <span aria-hidden="true"> → </span>
              <span className="sr-only">에서 </span>
              <strong>{cell.now === null ? "-" : makeCellDetailText(cell.column, cell.now, cell.runs)}</strong>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
