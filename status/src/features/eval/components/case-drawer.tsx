import { type JSX, type SyntheticEvent, useEffect, useRef } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { type CaseDiff, CellChange, ColumnKind, type EvalGrader, type MatrixCell, MetricUnit } from "@/features/eval/types/eval";
import { cellDetailText, cellText, cellTitle, columnLabelOf } from "@/features/eval/utils/cell";
import { valueText } from "@/features/eval/utils/eval";
import styles from "@styles/features/eval/components/case-drawer.module.css";

interface CaseDrawerProps {
  readonly diff: CaseDiff;
  readonly baselineLabel: string;
  readonly candidateLabel: string;
  readonly onClose: () => void;
}

// 스킬의 답은 마크다운(표, 목록, 코드)이라 그려서 보인다. 길면 상자 안에서 내려 본다
function Output({ label, text }: { label: string; text: string }): JSX.Element {
  return (
    <div className={styles.output}>
      <h4>{label}</h4>
      {text === ""
        ? <p className={styles.muted}>남은 답이 없어요. 예전 결과에는 실패한 회차의 답만 남았어요.</p>
        : <div className={styles.answer} tabIndex={0} role="region" aria-label={label}><MarkdownView text={text} compact /></div>}
    </div>
  );
}

// 채점 모델이 남긴 근거와 채점 기준. 둘 다 마크다운일 수 있다
function GraderReason({ grader }: { grader: EvalGrader }): JSX.Element {
  return (
    <>
      {grader.explanation === ""
        ? <p className={styles.muted}>채점 모델이 남긴 근거가 없어요.</p>
        : <div className={styles.reasonText}><MarkdownView text={grader.explanation} compact /></div>}
      {grader.rubric === ""
        ? null
        : (
          <div className={styles.rubric}>
            <span className={styles.rubricLabel}>채점 기준</span>
            <MarkdownView text={grader.rubric} compact />
          </div>
        )}
    </>
  );
}

function CellList({ title, cells, runsOf }: { title: string; cells: readonly MatrixCell[]; runsOf: (cell: MatrixCell) => number }): JSX.Element {
  return (
    <div>
      <h4>{title}</h4>
      <ul className={styles.cells}>
        {cells.map((cell: MatrixCell) => (
          <li key={cell.column.name} data-change={cell.change} data-kind={cell.column.kind} title={cellTitle(cell)}>
            <span className={styles.cellName}>{columnLabelOf(cell.column)}</span>
            <span className={styles.cellValues}>
              {cell.before === null ? "-" : cellDetailText(cell.column, cell.before, runsOf(cell))}
              <span aria-hidden="true"> → </span>
              <span className="sr-only">에서 </span>
              <strong>{cell.now === null ? "-" : cellDetailText(cell.column, cell.now, cell.runs)}</strong>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChangedCriteria({ diff }: { diff: CaseDiff }): JSX.Element {
  const changed: MatrixCell[] = diff.cells.filter((cell: MatrixCell) => cell.change === CellChange.REGRESSED || cell.change === CellChange.IMPROVED);
  return (
    <section>
      <h4>바뀐 칸과 채점 근거</h4>
      {changed.length === 0
        ? <p className={styles.muted}>기준 결과와 달라진 칸이 없어요.</p>
        : (
          <ul className={styles.reasons}>
            {changed.map((cell: MatrixCell) => {
              const grader: EvalGrader | undefined = cell.column.kind === ColumnKind.GATE
                ? diff.evalCase.graders.find((found: EvalGrader) => found.name === cell.column.name)
                : undefined;
              return (
                <li key={`${cell.column.kind}:${cell.column.name}`}>
                  <div className={styles.reasonHead}>
                    {cell.column.kind === ColumnKind.GATE ? <code>{columnLabelOf(cell.column)}</code> : <strong>{columnLabelOf(cell.column)}</strong>}
                    <span className={styles.chip} data-change={cell.change}>
                      {cellDetailText(cell.column, cell.before, cell.runs)} → {cellDetailText(cell.column, cell.now, cell.runs)}
                    </span>
                  </div>
                  {grader === undefined
                    ? <p className={styles.muted}>이 평가 항목의 채점기 결과가 모여 나온 점수예요. 위 채점기의 근거를 보세요.</p>
                    : <GraderReason grader={grader} />}
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}

// 바뀌지 않았어도 지금 실패한 채점기는 왜 실패했는지가 궁금하므로 근거를 함께 보인다
function FailedGraders({ diff }: { diff: CaseDiff }): JSX.Element | null {
  const changedNames: Set<string> = new Set(
    diff.cells
      .filter((cell: MatrixCell) => cell.column.kind === ColumnKind.GATE && (cell.change === CellChange.REGRESSED || cell.change === CellChange.IMPROVED))
      .map((cell: MatrixCell) => cell.column.name),
  );
  const failed: EvalGrader[] = diff.evalCase.graders.filter((grader: EvalGrader) => grader.passRate < 1 && !changedNames.has(grader.name));
  if (failed.length === 0) {
    return null;
  }
  return (
    <section>
      <h4>통과하지 못한 채점기</h4>
      <ul className={styles.reasons}>
        {failed.map((grader: EvalGrader) => (
          <li key={grader.name}>
            <div className={styles.reasonHead}>
              <code>{grader.name}</code>
              <span className={styles.chip} data-failed="true">{cellText({ kind: ColumnKind.GATE, name: grader.name, criterion: grader.criterion }, grader.passRate, grader.runs)}</span>
            </div>
            <GraderReason grader={grader} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * 사례 하나를 기준 결과와 나란히 보는 옆 창입니다. 좁은 화면에서는 화면을 다 덮습니다.
 *
 * 브라우저의 dialog 가 포커스를 창 안에 가두고, 닫으면 연 단추로 포커스를 돌려줍니다.
 */
export function CaseDrawer({ diff, baselineLabel, candidateLabel, onClose }: CaseDrawerProps): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog: HTMLDialogElement | null = dialogRef.current;
    if (dialog === null) {
      return;
    }
    // 창이 닫힐 때 React 가 dialog 를 먼저 떼어 내서 브라우저가 포커스를 돌려주지 못한다. 연 단추를 기억했다 돌려준다
    const opener: Element | null = document.activeElement;
    dialog.showModal();
    return (): void => {
      dialog.close();
      if (opener instanceof HTMLElement) {
        opener.focus();
      }
    };
  }, []);

  const gates: MatrixCell[] = diff.cells.filter((cell: MatrixCell) => cell.column.kind === ColumnKind.GATE && cell.now !== null);
  const axes: MatrixCell[] = diff.cells.filter((cell: MatrixCell) => cell.column.kind === ColumnKind.AXIS && cell.now !== null);
  const runsBefore = (cell: MatrixCell): number =>
    diff.before?.graders.find((found: EvalGrader) => found.name === cell.column.name)?.runs ?? cell.runs;
  return (
    <dialog
      ref={dialogRef}
      className={styles.drawer}
      aria-labelledby="case-drawer-title"
      // close 이벤트는 정리 함수의 dialog.close() 에도 불려, StrictMode 에서 열자마자 닫힌다. Esc 는 cancel 로 받는다
      onCancel={(event: SyntheticEvent<HTMLDialogElement>): void => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event): void => {
        // 창 바깥(배경)을 누르면 닫는다. 배경을 누르면 대상이 dialog 자신이다
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className={styles.body}>
        <header className={styles.head}>
          <div>
            <h3 id="case-drawer-title"><code>{diff.evalCase.name}</code></h3>
            {diff.evalCase.description === "" ? null : <p className={styles.description}>{diff.evalCase.description}</p>}
            {diff.evalCase.tags.length === 0
              ? null
              : <ul className={styles.tags}>{diff.evalCase.tags.map((tag: string) => <li key={tag}>{tag}</li>)}</ul>}
          </div>
          <button type="button" autoFocus onClick={onClose}>닫기</button>
        </header>
        {diff.regressed > 0 ? <p className={styles.banner} data-change={CellChange.REGRESSED}>회귀 · 기준 결과보다 떨어진 칸이 {diff.regressed}개예요</p> : null}
        {diff.regressed === 0 && diff.improved > 0 ? <p className={styles.banner} data-change={CellChange.IMPROVED}>개선 · 기준 결과보다 오른 칸이 {diff.improved}개예요</p> : null}
        {diff.before === null ? <p className={styles.banner} data-change={CellChange.NEW}>기준 결과에 없던 사례예요</p> : null}
        <dl className={styles.counters}>
          <div><dt>채점 통과</dt><dd>{diff.gatesPassed}/{diff.gatesTotal}</dd></div>
          <div><dt>항목 평균</dt><dd>{valueText(diff.axisMean, MetricUnit.SCORE)}</dd></div>
          <div><dt>회귀</dt><dd data-change={diff.regressed > 0 ? CellChange.REGRESSED : undefined}>▼{diff.regressed}</dd></div>
          <div><dt>개선</dt><dd data-change={diff.improved > 0 ? CellChange.IMPROVED : undefined}>▲{diff.improved}</dd></div>
        </dl>
        <div className={styles.outputs}>
          <Output label={`기준 ${baselineLabel}의 답`} text={diff.before?.output ?? ""} />
          <Output label={`후보 ${candidateLabel}의 답`} text={diff.evalCase.output} />
        </div>
        <div className={styles.lists}>
          <CellList title={`채점기 결과 · ${baselineLabel} → ${candidateLabel}`} cells={gates} runsOf={runsBefore} />
          <CellList title={`항목별 등급 · ${baselineLabel} → ${candidateLabel}`} cells={axes} runsOf={runsBefore} />
        </div>
        <ChangedCriteria diff={diff} />
        <FailedGraders diff={diff} />
      </div>
    </dialog>
  );
}
