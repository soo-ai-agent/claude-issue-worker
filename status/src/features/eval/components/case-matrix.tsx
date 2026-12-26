import type { JSX } from "react";

import tableStyles from "@/components/ui/data-table.module.css";
import { Button } from "@/components/ui/button";
import { CaseMatrixRow } from "@/features/eval/components/case-matrix-row";
import { type CaseMatrixView, useCaseMatrix } from "@/features/eval/hooks/use-case-matrix";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { FilterCount } from "@/features/eval/types/filter-count";
import { columnLabelOf } from "@/features/eval/utils/cell";
import styles from "./case-matrix.module.css";

interface CaseMatrixProps {
  readonly diffs: readonly CaseDiff[];
  readonly columns: readonly MatrixColumn[];
  readonly onOpen: (name: string) => void;
}

/** 사례 × 채점기 표입니다. 평가 항목 열도 뒤에 붙습니다. 기준 결과보다 떨어진 칸은 빨간 테두리, 오른 칸은 초록 테두리입니다. 사례를 누르면 자세히 봅니다. */
export function CaseMatrix({ diffs, columns, onOpen }: CaseMatrixProps): JSX.Element {
  const matrix: CaseMatrixView = useCaseMatrix(diffs, columns);
  return (
    <div>
      <div className={styles.tabs} role="group" aria-label="사례 거르기">
        {matrix.filters.map((item: FilterCount): JSX.Element => (
          <Button key={item.filter} aria-pressed={matrix.filter === item.filter} onClick={(): void => matrix.changeFilter(item.filter)}>
            {item.label} <span className={styles.count}>{item.count}</span>
          </Button>
        ))}
      </div>
      <div className={tableStyles.scroll}>
        <table className={`${tableStyles.table} ${styles.matrix}`}>
          <thead>
            <tr>
              <th rowSpan={2}>사례</th>
              {matrix.gateCount === 0 ? null : <th colSpan={matrix.gateCount} className={styles.group}>채점기 · 통과/실패</th>}
              <th colSpan={matrix.axisCount} className={styles.group}>평가 항목 · S 강함 · A 보통 · W 약함</th>
            </tr>
            <tr>
              {columns.map((column: MatrixColumn): JSX.Element => (
                <th key={`${column.kind}:${column.name}`} className={styles.columnHead} data-kind={column.kind}>{columnLabelOf(column)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.shown.map((diff: CaseDiff): JSX.Element => <CaseMatrixRow key={diff.evalCase.name} diff={diff} onOpen={onOpen} />)}
          </tbody>
        </table>
        {matrix.shown.length === 0 ? <p className={tableStyles.empty}>이 거르기에 맞는 사례가 없어요.</p> : null}
      </div>
    </div>
  );
}
