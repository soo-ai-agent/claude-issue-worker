import type { JSX, MouseEvent } from "react";

import { Button } from "@/components/ui/button";
import { CaseMatrixCell } from "@/features/eval/components/case-matrix-cell";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CellChange } from "@/features/eval/types/cell-change";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import styles from "./case-matrix.module.css";

export function CaseMatrixRow({ diff, onOpen }: { readonly diff: CaseDiff; readonly onOpen: (name: string) => void }): JSX.Element {
  function open(): void {
    onOpen(diff.evalCase.name);
  }

  function openByButton(event: MouseEvent<HTMLButtonElement>): void {
    event.stopPropagation();
    open();
  }

  return (
    <tr className={styles.row} onClick={open}>
      <th scope="row" className={styles.caseHead}>
        <Button className={styles.open} onClick={openByButton}>{diff.evalCase.name}</Button>
        {diff.regressedCount > 0 ? <span className={styles.badge} data-change={CellChange.REGRESSED}>▼{diff.regressedCount}</span> : null}
        {diff.improvedCount > 0 ? <span className={styles.badge} data-change={CellChange.IMPROVED}>▲{diff.improvedCount}</span> : null}
      </th>
      {diff.cells.map((cell: MatrixCell): JSX.Element => <CaseMatrixCell key={`${cell.column.kind}:${cell.column.name}`} cell={cell} />)}
    </tr>
  );
}
