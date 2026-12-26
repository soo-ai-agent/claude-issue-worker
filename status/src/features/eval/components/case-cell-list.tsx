import type { JSX } from "react";

import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { ColumnKind } from "@/features/eval/types/column-kind";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import { cellsOfKind, runsBeforeOf } from "@/features/eval/utils/case-detail";
import { cellDetailText, cellTitle, columnLabelOf } from "@/features/eval/utils/cell";
import styles from "./case-drawer.module.css";

/** 사례의 채점기 칸이나 평가 항목 칸을 기준 결과의 값과 나란히 적은 목록입니다. */
export function CaseCellList({ title, diff, kind }: { readonly title: string; readonly diff: CaseDiff; readonly kind: ColumnKind }): JSX.Element {
  return (
    <div>
      <h4>{title}</h4>
      <ul className={styles.cells}>
        {cellsOfKind(diff, kind).map((cell: MatrixCell): JSX.Element => (
          <li key={cell.column.name} data-change={cell.change} data-kind={cell.column.kind} title={cellTitle(cell)}>
            <span className={styles.cellName}>{columnLabelOf(cell.column)}</span>
            <span className={styles.cellValues}>
              {cell.before === null ? "-" : cellDetailText(cell.column, cell.before, runsBeforeOf(diff, cell))}
              <span aria-hidden="true"> → </span>
              <span className="sr-only">에서 </span>
              <strong>{cell.now === null ? "-" : cellDetailText(cell.column, cell.now, cell.runs)}</strong>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
