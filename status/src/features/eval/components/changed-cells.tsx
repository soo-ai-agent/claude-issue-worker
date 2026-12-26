import type { JSX } from "react";

import { ChangedCellItem } from "@/features/eval/components/changed-cell-item";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import { changedCellsOf, graderOfCell } from "@/features/eval/utils/case-detail";
import styles from "./case-drawer.module.css";

/** 사례에서 기준 결과보다 떨어지거나 오른 칸과 그 근거입니다. */
export function ChangedCells({ diff }: { readonly diff: CaseDiff }): JSX.Element {
  const changed: MatrixCell[] = changedCellsOf(diff);
  return (
    <section>
      <h4>바뀐 칸과 채점 근거</h4>
      {changed.length === 0
        ? <p className={styles.muted}>기준 결과와 달라진 칸이 없어요.</p>
        : (
          <ul className={styles.reasons}>
            {changed.map((cell: MatrixCell): JSX.Element => (
              <ChangedCellItem key={`${cell.column.kind}:${cell.column.name}`} cell={cell} grader={graderOfCell(diff, cell)} />
            ))}
          </ul>
        )}
    </section>
  );
}
