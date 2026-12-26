import type { JSX, MouseEvent } from "react";

import { Button } from "@/components/ui/button";
import { CaseMatrixCell } from "@/features/eval/components/case-matrix-cell";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CellChange } from "@/features/eval/types/cell-change";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import styles from "./case-matrix.module.css";

/** 사례 한 줄입니다. 누르면 그 사례를 자세히 봐요. */
export function CaseMatrixRow({ diff, onOpen }: { readonly diff: CaseDiff; readonly onOpen: (name: string) => void }): JSX.Element {
  function open(): void {
    onOpen(diff.evalCase.name);
  }

  function openByButton(event: MouseEvent<HTMLButtonElement>): void {
    // 줄의 onClick 까지 올라가면 두 번 연다
    event.stopPropagation();
    open();
  }

  // 여는 버튼은 사례 이름이다. 줄의 onClick 은 마우스로 아무 칸이나 눌러도 열리게 하는 덤이라 키보드로는 버튼을 쓴다
  return (
    <tr className={styles.row} onClick={open}>
      <th scope="row" className={styles.caseHead}>
        <Button className={styles.open} onClick={openByButton}>{diff.evalCase.name}</Button>
        {diff.regressed > 0 ? <span className={styles.badge} data-change={CellChange.REGRESSED}>▼{diff.regressed}</span> : null}
        {diff.improved > 0 ? <span className={styles.badge} data-change={CellChange.IMPROVED}>▲{diff.improved}</span> : null}
      </th>
      {diff.cells.map((cell: MatrixCell): JSX.Element => <CaseMatrixCell key={`${cell.column.kind}:${cell.column.name}`} cell={cell} />)}
    </tr>
  );
}
