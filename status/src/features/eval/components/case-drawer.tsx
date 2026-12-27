import { type MouseEvent, type SyntheticEvent, useLayoutEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { CaseCellList } from "@/features/eval/components/case-cell-list";
import { CaseOutput } from "@/features/eval/components/case-output";
import { ChangedCells } from "@/features/eval/components/changed-cells";
import { FailedGraders } from "@/features/eval/components/failed-graders";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { makeValueText } from "@/features/eval/utils/eval";
import styles from "./case-drawer.module.css";

interface CaseDrawerProps {
  diff: CaseDiff;
  baselineLabel: string;
  candidateLabel: string;
  onClose: () => void;
}

export function CaseDrawer({ diff, baselineLabel, candidateLabel, onClose }: CaseDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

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
              <code>{diff.evalCase.name}</code>
            </h3>
            {diff.evalCase.description === "" ? null : (
              <p className={styles.description}>{diff.evalCase.description}</p>
            )}
            {diff.evalCase.tags.length === 0 ? null : (
              <ul className={styles.tags}>
                {diff.evalCase.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            )}
          </div>
          <Button autoFocus onClick={onClose}>
            닫기
          </Button>
        </header>
        {diff.before === null ? (
          <p className={styles.banner} data-change={CellChange.NEW}>
            기준 결과에 없던 사례예요
          </p>
        ) : null}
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
        <div className={styles.outputs}>
          <CaseOutput label={`기준 ${baselineLabel}의 답`} text={diff.before?.output ?? ""} />
          <CaseOutput label={`후보 ${candidateLabel}의 답`} text={diff.evalCase.output} />
        </div>
        <div className={styles.lists}>
          <CaseCellList
            title={`채점기 결과 · ${baselineLabel} → ${candidateLabel}`}
            diff={diff}
            kind={ColumnKind.GATE}
          />
          <CaseCellList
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
