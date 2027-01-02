import { type MouseEvent, useState, type JSX } from "react";

import { Button } from "@/components/ui/button";
import tableStyles from "@/components/ui/data-table.module.css";
import { getColumnLabel, makeCellText, makeCellTitle } from "@/features/eval/utils/cell";
import { filterCases, getColumnKey } from "@/features/eval/utils/compare";
import styles from "./case-matrix.module.css";
import { type CaseDiff, CaseFilter, CellChange, ColumnKind, type FilledCell, type MatrixCell, type MatrixColumn } from "@/features/eval/types";

interface FilterTab {
  filter: CaseFilter;
  label: string;
}

const FILTERS: FilterTab[] = [
  { filter: CaseFilter.ALL, label: "전체" },
  { filter: CaseFilter.REGRESSED, label: "회귀" },
  { filter: CaseFilter.IMPROVED, label: "개선" },
  { filter: CaseFilter.FAILED, label: "실패" },
];

const CHANGE_MARKS: Record<FilledCell["change"], string> = {
  [CellChange.REGRESSED]: "▼",
  [CellChange.IMPROVED]: "▲",
  [CellChange.SAME]: "",
  [CellChange.NEW]: "",
};

interface CaseMatrixProps {
  diffs: CaseDiff[];
  columns: MatrixColumn[];
  onOpen: (name: string) => void;
}

export function CaseMatrix({ diffs, columns, onOpen }: CaseMatrixProps): JSX.Element {
  const [shownFilter, setShownFilter] = useState<CaseFilter>(CaseFilter.ALL);
  const shownDiffs: CaseDiff[] = filterCases(diffs, shownFilter);
  const graderCount: number = columns.filter((column: MatrixColumn): boolean => column.kind === ColumnKind.GRADER).length;
  const criterionCount: number = columns.length - graderCount;
  return (
    <div>
      <div className={styles.tabs} role="group" aria-label="사례 거르기">
        {FILTERS.map(
          ({ filter, label }: FilterTab): JSX.Element => (
            <Button key={filter} aria-pressed={shownFilter === filter} onClick={(): void => setShownFilter(filter)}>
              {label} <span className={styles.count}>{filterCases(diffs, filter).length}</span>
            </Button>
          ),
        )}
      </div>
      <div className={tableStyles.scroll}>
        <table className={`${tableStyles.table} ${styles.matrix}`}>
          <thead>
            <tr>
              <th scope="col" rowSpan={2}>
                사례
              </th>
              {graderCount > 0 ? (
                <th scope="colgroup" colSpan={graderCount} className={styles.group}>
                  채점기 · 통과/실패
                </th>
              ) : (
                <></>
              )}
              {criterionCount > 0 ? (
                <th scope="colgroup" colSpan={criterionCount} className={styles.group}>
                  평가 항목 · S 강함 · A 보통 · W 약함
                </th>
              ) : (
                <></>
              )}
            </tr>
            <tr>
              {columns.map(
                (column: MatrixColumn): JSX.Element => (
                  <th scope="col" key={getColumnKey(column)} className={styles.columnHead} data-kind={column.kind}>
                    {getColumnLabel(column)}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {shownDiffs.map(
              (diff: CaseDiff): JSX.Element => (
                <CaseRow key={diff.evalCase.name} diff={diff} onOpen={onOpen} />
              ),
            )}
          </tbody>
        </table>
        {shownDiffs.length === 0 ? <p className={tableStyles.empty}>이 거르기에 맞는 사례가 없어요.</p> : <></>}
      </div>
    </div>
  );
}

function CaseRow({ diff, onOpen }: { diff: CaseDiff; onOpen: (name: string) => void }): JSX.Element {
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
        <Button className={styles.open} onClick={openByButton}>
          {diff.evalCase.name}
        </Button>
        {diff.regressedCount > 0 ? (
          <span className={styles.badge} data-change={CellChange.REGRESSED}>
            ▼{diff.regressedCount}
          </span>
        ) : (
          <></>
        )}
        {diff.improvedCount > 0 ? (
          <span className={styles.badge} data-change={CellChange.IMPROVED}>
            ▲{diff.improvedCount}
          </span>
        ) : (
          <></>
        )}
      </th>
      {diff.cells.map(
        (cell: MatrixCell): JSX.Element => (
          <GradeCell key={getColumnKey(cell.column)} cell={cell} />
        ),
      )}
    </tr>
  );
}

function GradeCell({ cell }: { cell: MatrixCell }): JSX.Element {
  if (cell.change === CellChange.EMPTY) {
    return (
      <td className={styles.cell}>
        <span className={styles.none} aria-label="없음">
          ·
        </span>
      </td>
    );
  }
  const { kind }: MatrixColumn = cell.column;
  return (
    <td className={styles.cell} data-change={cell.change} data-value={kind === ColumnKind.GRADER ? cell.candidate.value : undefined} title={makeCellTitle(cell)}>
      {makeCellText(kind, cell.candidate)}
      <span className={styles.mark}>{CHANGE_MARKS[cell.change]}</span>
    </td>
  );
}
