// 사례 하나를 자세히 보는 옆 창. 기준과 후보의 답, 칸마다의 결과, 채점 근거를 보인다
import { type MouseEvent, type SyntheticEvent, useLayoutEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { MarkdownView } from "@/components/ui/markdown";
import { ChangedCells, FailedGraders } from "@/features/eval/components/case-reasons";
import { getColumnLabel, makeCellDetailText, makeCellTitle } from "@/features/eval/utils/cell";
import { makeValueText } from "@/features/eval/utils/eval";
import styles from "./case-drawer.module.css";
import {
  type CaseDiff,
  CellChange,
  ColumnKind,
  type MatrixCell,
  MetricUnit,
} from "@/features/eval/types";

interface CaseDrawerProps {
  diff: CaseDiff;
  baselineLabel: string;
  candidateLabel: string;
  onClose: () => void;
}

export function CaseDrawer({ diff, baselineLabel, candidateLabel, onClose }: CaseDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { evalCase } = diff;

  // 화면에서 빠지기 전에 닫아야 브라우저가 창을 연 단추로 포커스를 돌려준다
  useLayoutEffect((): (() => void) | undefined => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return undefined;
    }
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    onClose();
  }

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  return (
    // close 이벤트는 정리할 때의 dialog.close() 에도 불려 StrictMode 에서 바로 닫히므로 cancel 로 받는다
    <dialog
      ref={dialogRef}
      className={styles.drawer}
      aria-labelledby="case-drawer-title"
      onCancel={handleCancel}
      onClick={closeOnBackdrop}
    >
      <div className={styles.body}>
        <header className={styles.head}>
          <div>
            <h3 id="case-drawer-title">
              <code>{evalCase.name}</code>
            </h3>
            {evalCase.description !== "" && (
              <p className={styles.description}>{evalCase.description}</p>
            )}
            {evalCase.tags.length > 0 && (
              <ul className={styles.tags}>
                {evalCase.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            )}
          </div>
          <Button autoFocus onClick={onClose}>
            닫기
          </Button>
        </header>
        {diff.before === null && (
          <p className={styles.banner} data-change={CellChange.NEW}>
            기준 결과에 없던 사례예요
          </p>
        )}
        <Counters diff={diff} />
        <div className={styles.outputs}>
          <CaseOutput label={`기준 ${baselineLabel}의 답`} text={diff.before?.output ?? ""} />
          <CaseOutput label={`후보 ${candidateLabel}의 답`} text={evalCase.output} />
        </div>
        <div className={styles.lists}>
          <CellList
            title={`채점기 결과 · ${baselineLabel} → ${candidateLabel}`}
            diff={diff}
            kind={ColumnKind.GATE}
          />
          <CellList
            title={`항목별 등급 · ${baselineLabel} → ${candidateLabel}`}
            diff={diff}
            kind={ColumnKind.AXIS}
          />
        </div>
        <ChangedCells diff={diff} />
        <FailedGraders diff={diff} />
      </div>
    </dialog>
  );
}

function Counters({ diff }: { diff: CaseDiff }) {
  return (
    <dl className={styles.counters}>
      <div>
        <dt>채점 통과</dt>
        <dd>
          {diff.gatesPassed}/{diff.gatesTotal}
        </dd>
      </div>
      <div>
        <dt>항목 평균</dt>
        <dd>{makeValueText(diff.axisMean, MetricUnit.SCORE)}</dd>
      </div>
      <div>
        <dt>회귀</dt>
        <dd data-change={diff.regressedCount > 0 ? CellChange.REGRESSED : undefined}>
          ▼{diff.regressedCount}
        </dd>
      </div>
      <div>
        <dt>개선</dt>
        <dd data-change={diff.improvedCount > 0 ? CellChange.IMPROVED : undefined}>
          ▲{diff.improvedCount}
        </dd>
      </div>
    </dl>
  );
}

function CaseOutput({ label, text }: { label: string; text: string }) {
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

function CellList({ title, diff, kind }: CellListProps) {
  const cells = diff.cells.filter((cell) => cell.column.kind === kind && cell.now !== null);
  return (
    <div>
      <h4>{title}</h4>
      <ul className={styles.cells}>
        {cells.map((cell) => (
          <li
            key={cell.column.name}
            data-change={cell.change}
            data-kind={cell.column.kind}
            title={makeCellTitle(cell)}
          >
            <span className={styles.cellName}>{getColumnLabel(cell.column)}</span>
            <span className={styles.cellValues}>
              {cell.before === null
                ? "-"
                : makeCellDetailText(cell.column, cell.before, getBeforeRuns(diff, cell))}
              <span aria-hidden="true"> → </span>
              <span className="sr-only">에서 </span>
              <strong>{makeCellDetailText(cell.column, cell.now, cell.runs)}</strong>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// 기준을 채점할 때의 반복 횟수. 모르면 후보의 횟수를 쓴다
function getBeforeRuns(diff: CaseDiff, cell: MatrixCell): number {
  const grader = diff.before?.graders.find((found) => found.name === cell.column.name);
  return grader?.runs ?? cell.runs;
}
