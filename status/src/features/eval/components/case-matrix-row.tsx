import type { MouseEvent } from "react";

import { Button } from "@/components/ui/button";
import { CaseMatrixCell } from "@/features/eval/components/case-matrix-cell";
import styles from "./case-matrix.module.css";
import { type CaseDiff, CellChange } from "@/features/eval/types";

export function CaseMatrixRow({
  diff,
  onOpen,
}: {
  diff: CaseDiff;
  onOpen: (name: string) => void;
}) {
  function open() {
    onOpen(diff.evalCase.name);
  }

  function openByButton(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    open();
  }

  return (
    <tr className={styles.row} onClick={open}>
      <th scope="row" className={styles.caseHead}>
        <Button className={styles.open} onClick={openByButton}>
          {diff.evalCase.name}
        </Button>
        {diff.regressedCount > 0 ? (
          <span className={styles.badge} data-change={CellChange.REGRESSED}>
            ▼{diff.regressedCount}
          </span>
        ) : null}
        {diff.improvedCount > 0 ? (
          <span className={styles.badge} data-change={CellChange.IMPROVED}>
            ▲{diff.improvedCount}
          </span>
        ) : null}
      </th>
      {diff.cells.map((cell) => (
        <CaseMatrixCell key={`${cell.column.kind}:${cell.column.name}`} cell={cell} />
      ))}
    </tr>
  );
}
