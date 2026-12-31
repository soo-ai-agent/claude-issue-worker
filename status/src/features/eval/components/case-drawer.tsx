import { type MouseEvent, type SyntheticEvent, useLayoutEffect, useRef, type JSX, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import { MarkdownView } from "@/components/ui/markdown";
import { ChangedCells, FailedGraders } from "@/features/eval/components/case-reasons";
import { getColumnLabel, makeCellDetailText, makeCellTitle } from "@/features/eval/utils/cell";
import { makeValueText } from "@/features/eval/utils/eval";
import styles from "./case-drawer.module.css";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { MatrixCell } from "@/features/eval/types/matrix-cell";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import baseStyles from "@/components/ui/base.module.css";

interface CaseDrawerProps {
  diff: CaseDiff;
  baselineLabel: string;
  candidateLabel: string;
  onClose: () => void;
}

export function CaseDrawer({ diff, baselineLabel, candidateLabel, onClose }: CaseDrawerProps): JSX.Element {
  const dialogRef: RefObject<HTMLDialogElement | null> = useRef<HTMLDialogElement>(null);
  const { evalCase }: CaseDiff = diff;

  // 화면에서 빠지기 전에 닫아야 브라우저가 창을 연 단추로 포커스를 돌려준다
  useLayoutEffect((): (() => void) | undefined => {
    const dialog: HTMLDialogElement | null = dialogRef.current;
    if (dialog === null) {
      return undefined;
    }
    dialog.showModal();
    return (): void => dialog.close();
  }, []);

  function closeOnCancel(event: SyntheticEvent<HTMLDialogElement>): void {
    event.preventDefault();
    onClose();
  }

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>): void {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  return (
    // close 이벤트는 정리할 때의 dialog.close() 에도 불려 StrictMode 에서 바로 닫히므로 cancel 로 받는다
    <dialog ref={dialogRef} className={styles.drawer} aria-labelledby="case-drawer-title" onCancel={closeOnCancel} onClick={closeOnBackdrop}>
      <div className={styles.body}>
        <header className={styles.head}>
          <div>
            <h3 id="case-drawer-title">
              <code>{evalCase.name}</code>
            </h3>
            {evalCase.description !== "" ? <p className={styles.description}>{evalCase.description}</p> : <></>}
            {evalCase.tags.length > 0 ? (
              <ul className={styles.tags}>
                {evalCase.tags.map(
                  (tag: string): JSX.Element => (
                    <li key={tag}>{tag}</li>
                  ),
                )}
              </ul>
            ) : (
              <></>
            )}
          </div>
          <Button autoFocus onClick={onClose}>
            닫기
          </Button>
        </header>
        {diff.baselineCase === null ? (
          <p className={styles.banner} data-change={CellChange.NEW}>
            기준 결과에 없던 사례예요
          </p>
        ) : (
          <></>
        )}
        <Counters diff={diff} />
        <div className={styles.outputs}>
          <CaseOutput label={`기준 ${baselineLabel}의 답`} text={diff.baselineCase?.output ?? ""} />
          <CaseOutput label={`후보 ${candidateLabel}의 답`} text={evalCase.output} />
        </div>
        <div className={styles.lists}>
          <CellList title={`채점기 결과 · ${baselineLabel} → ${candidateLabel}`} diff={diff} kind={ColumnKind.GRADER} />
          <CellList title={`항목별 등급 · ${baselineLabel} → ${candidateLabel}`} diff={diff} kind={ColumnKind.CRITERION} />
        </div>
        <ChangedCells diff={diff} />
        <FailedGraders diff={diff} />
      </div>
    </dialog>
  );
}

function Counters({ diff }: { diff: CaseDiff }): JSX.Element {
  return (
    <dl className={styles.counters}>
      <div>
        <dt>채점 통과</dt>
        <dd>
          {diff.passedGraderCount}/{diff.graderCount}
        </dd>
      </div>
      <div>
        <dt>항목 평균</dt>
        <dd>{makeValueText(diff.criterionAverage, MetricUnit.SCORE)}</dd>
      </div>
      <div>
        <dt>회귀</dt>
        <dd data-change={diff.regressedCount > 0 ? CellChange.REGRESSED : undefined}>▼{diff.regressedCount}</dd>
      </div>
      <div>
        <dt>개선</dt>
        <dd data-change={diff.improvedCount > 0 ? CellChange.IMPROVED : undefined}>▲{diff.improvedCount}</dd>
      </div>
    </dl>
  );
}

function CaseOutput({ label, text }: { label: string; text: string }): JSX.Element {
  return (
    <div className={styles.output}>
      <h4>{label}</h4>
      {text === "" ? (
        <p className={styles.muted}>남은 답이 없어요. 예전 결과에는 실패한 회차의 답만 남았어요.</p>
      ) : (
        <div className={styles.answer} tabIndex={0} role="region" aria-label={label}>
          <MarkdownView text={text} compact />
        </div>
      )}
    </div>
  );
}

interface CellListProps {
  title: string;
  diff: CaseDiff;
  kind: ColumnKind;
}

function CellList({ title, diff, kind }: CellListProps): JSX.Element {
  const cells: MatrixCell[] = diff.cells.filter((cell: MatrixCell): boolean => cell.column.kind === kind && cell.candidate !== null);
  return (
    <div>
      <h4>{title}</h4>
      <ul className={styles.cells}>
        {cells.map(
          (cell: MatrixCell): JSX.Element => (
            <li key={cell.column.name} data-change={cell.change} data-kind={cell.column.kind} title={makeCellTitle(cell)}>
              <span className={styles.cellName}>{getColumnLabel(cell.column)}</span>
              <span className={styles.cellValues}>
                {cell.baseline === null ? "-" : makeCellDetailText(cell.column, cell.baseline, cell.baselineRuns)}
                <span aria-hidden="true"> → </span>
                <span className={baseStyles.srOnly}>에서 </span>
                <strong>{makeCellDetailText(cell.column, cell.candidate, cell.runs)}</strong>
              </span>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
