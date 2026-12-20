import { type JSX, useState } from "react";

import { type CaseDiff, CaseFilter, CellChange, ColumnKind, type MatrixCell, type MatrixColumn } from "@/features/eval/types/eval";
import { cellText, cellTitle, columnLabelOf } from "@/features/eval/utils/cell";
import { filterCases, regressionHotspots } from "@/features/eval/utils/compare";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/features/eval/components/case-matrix.module.css";

const FILTERS: readonly { filter: CaseFilter; label: string }[] = [
  { filter: CaseFilter.ALL, label: "전체" },
  { filter: CaseFilter.REGRESSED, label: "회귀" },
  { filter: CaseFilter.IMPROVED, label: "개선" },
  { filter: CaseFilter.FAILED, label: "실패" },
];

// 색만으로 바뀐 칸을 가르지 않게 표시도 붙인다
const CHANGE_MARKS: Record<CellChange, string> = {
  [CellChange.REGRESSED]: "▼",
  [CellChange.IMPROVED]: "▲",
  [CellChange.SAME]: "",
  [CellChange.NEW]: "",
};

interface CaseMatrixProps {
  readonly diffs: readonly CaseDiff[];
  readonly columns: readonly MatrixColumn[];
  readonly onOpen: (name: string) => void;
}

function Cell({ cell }: { cell: MatrixCell }): JSX.Element {
  const text: string = cellText(cell.column, cell.now, cell.runs);
  return (
    <td className={styles.cell} data-change={cell.change} data-value={cell.column.kind === ColumnKind.GATE ? cell.now : undefined} title={text === "" ? undefined : cellTitle(cell)}>
      {text === "" ? <span className={styles.none} aria-label="없음">·</span> : <>{text}<span className={styles.mark}>{CHANGE_MARKS[cell.change]}</span></>}
    </td>
  );
}

/** 회귀가 많은 채점기와 평가 항목입니다. 회귀가 없으면 거르기 단추의 「회귀 0」이 이미 알리므로 그리지 않아요. */
export function RegressionHotspots({ diffs }: { diffs: readonly CaseDiff[] }): JSX.Element | null {
  const spots: { column: MatrixColumn; count: number }[] = regressionHotspots(diffs).slice(0, 3);
  if (spots.length === 0) {
    return null;
  }
  return (
    <p className={styles.hotspots}>
      <strong>회귀가 몰린 곳</strong>{" "}
      {spots.map((spot: { column: MatrixColumn; count: number }) => `${columnLabelOf(spot.column)} ${spot.count}칸`).join(" · ")}
    </p>
  );
}

/** 사례 × 채점기 표입니다. 평가 항목 열도 뒤에 붙습니다. 기준 결과보다 떨어진 칸은 빨간 테두리, 오른 칸은 초록 테두리입니다. 사례를 누르면 자세히 봅니다. */
export function CaseMatrix({ diffs, columns, onOpen }: CaseMatrixProps): JSX.Element {
  const [filter, setFilter] = useState<CaseFilter>(CaseFilter.ALL);
  const shown: CaseDiff[] = filterCases(diffs, filter);
  const gateCount: number = columns.filter((column: MatrixColumn) => column.kind === ColumnKind.GATE).length;
  return (
    <div>
      <div className={styles.tabs} role="group" aria-label="사례 거르기">
        {FILTERS.map((item: { filter: CaseFilter; label: string }) => (
          <button key={item.filter} type="button" aria-pressed={filter === item.filter} onClick={(): void => setFilter(item.filter)}>
            {item.label} <span className={styles.count}>{filterCases(diffs, item.filter).length}</span>
          </button>
        ))}
      </div>
      <div className={tableStyles.scroll}>
        <table className={`${tableStyles.table} ${styles.matrix}`}>
          <thead>
            <tr>
              <th rowSpan={2}>사례</th>
              {gateCount === 0 ? null : <th colSpan={gateCount} className={styles.group}>채점기 · 통과/실패</th>}
              <th colSpan={columns.length - gateCount} className={styles.group}>평가 항목 · S 강함 · A 보통 · W 약함</th>
            </tr>
            <tr>
              {columns.map((column: MatrixColumn) => (
                <th key={`${column.kind}:${column.name}`} className={styles.columnHead} data-kind={column.kind}>{columnLabelOf(column)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((diff: CaseDiff) => (
              <tr key={diff.evalCase.name} className={styles.row} onClick={(): void => onOpen(diff.evalCase.name)}>
                <th scope="row" className={styles.caseHead}>
                  <button type="button" className={styles.open} onClick={(event): void => { event.stopPropagation(); onOpen(diff.evalCase.name); }}>
                    {diff.evalCase.name}
                  </button>
                  {diff.regressed > 0 ? <span className={styles.badge} data-change={CellChange.REGRESSED}>▼{diff.regressed}</span> : null}
                  {diff.improved > 0 ? <span className={styles.badge} data-change={CellChange.IMPROVED}>▲{diff.improved}</span> : null}
                </th>
                {diff.cells.map((cell: MatrixCell) => <Cell key={`${cell.column.kind}:${cell.column.name}`} cell={cell} />)}
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 ? <p className={tableStyles.empty}>이 거르기에 맞는 사례가 없어요.</p> : null}
      </div>
    </div>
  );
}
