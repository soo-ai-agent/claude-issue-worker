import tableStyles from "@/components/ui/data-table.module.css";
import { Button } from "@/components/ui/button";
import { CaseMatrixRow } from "@/features/eval/components/case-matrix-row";
import { useCaseMatrix } from "@/features/eval/hooks/use-case-matrix";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import { getColumnLabel } from "@/features/eval/utils/cell";
import styles from "./case-matrix.module.css";

interface CaseMatrixProps {
  diffs: CaseDiff[];
  columns: MatrixColumn[];
  onOpen: (name: string) => void;
}

export function CaseMatrix({ diffs, columns, onOpen }: CaseMatrixProps) {
  const matrix = useCaseMatrix(diffs, columns);
  return (
    <div>
      <div className={styles.tabs} role="group" aria-label="사례 거르기">
        {matrix.filterCounts.map((item) => (
          <Button
            key={item.filter}
            aria-pressed={matrix.filter === item.filter}
            onClick={() => matrix.changeFilter(item.filter)}
          >
            {item.label} <span className={styles.count}>{item.count}</span>
          </Button>
        ))}
      </div>
      <div className={tableStyles.scroll}>
        <table className={`${tableStyles.table} ${styles.matrix}`}>
          <thead>
            <tr>
              <th rowSpan={2}>사례</th>
              {matrix.gateCount === 0 ? null : (
                <th colSpan={matrix.gateCount} className={styles.group}>
                  채점기 · 통과/실패
                </th>
              )}
              <th colSpan={matrix.axisCount} className={styles.group}>
                평가 항목 · S 강함 · A 보통 · W 약함
              </th>
            </tr>
            <tr>
              {columns.map((column) => (
                <th
                  key={`${column.kind}:${column.name}`}
                  className={styles.columnHead}
                  data-kind={column.kind}
                >
                  {getColumnLabel(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.shownCases.map((diff) => (
              <CaseMatrixRow key={diff.evalCase.name} diff={diff} onOpen={onOpen} />
            ))}
          </tbody>
        </table>
        {matrix.shownCases.length === 0 ? (
          <p className={tableStyles.empty}>이 거르기에 맞는 사례가 없어요.</p>
        ) : null}
      </div>
    </div>
  );
}
