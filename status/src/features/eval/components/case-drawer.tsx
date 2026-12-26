import { type JSX, type MouseEvent, type RefObject, type SyntheticEvent, useLayoutEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { CaseCellList } from "@/features/eval/components/case-cell-list";
import { CaseOutput } from "@/features/eval/components/case-output";
import { ChangedCells } from "@/features/eval/components/changed-cells";
import { FailedGraders } from "@/features/eval/components/failed-graders";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { valueText } from "@/features/eval/utils/eval";
import styles from "./case-drawer.module.css";

interface CaseDrawerProps {
  readonly diff: CaseDiff;
  readonly baselineLabel: string;
  readonly candidateLabel: string;
  readonly onClose: () => void;
}

/**
 * 사례 하나를 기준 결과와 나란히 보는 옆 창입니다. 그려지는 동안 열려 있고, 좁은 화면에서는 화면을 다 덮습니다.
 *
 * 브라우저의 dialog 가 포커스를 창 안에 가두고, 닫으면 연 단추로 포커스를 돌려줍니다.
 */
export function CaseDrawer({ diff, baselineLabel, candidateLabel, onClose }: CaseDrawerProps): JSX.Element {
  const dialogRef: RefObject<HTMLDialogElement | null> = useRef<HTMLDialogElement>(null);

  // 네이티브 <dialog> 를 모달(포커스 가두기, 뒤 화면 막기)로 여는 방법은 showModal() 뿐이라 ref 로 부른다.
  // 화면에서 빠지기 전에 닫아야 브라우저가 포커스를 창을 연 자리로 돌려준다. 그래서 layout effect 다
  useLayoutEffect((): (() => void) | undefined => {
    const dialog: HTMLDialogElement | null = dialogRef.current;
    if (dialog === null) {
      return undefined;
    }
    dialog.showModal();
    return (): void => dialog.close();
  }, []);

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>): void {
    event.preventDefault();
    onClose();
  }

  // 창 바깥(배경)을 누르면 닫는다. 배경을 누르면 대상이 dialog 자신이다
  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>): void {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  return (
    // close 이벤트는 정리 함수의 dialog.close() 에도 불려, StrictMode 에서 열자마자 닫힌다. Esc 는 cancel 로 받는다
    <dialog ref={dialogRef} className={styles.drawer} aria-labelledby="case-drawer-title" onCancel={handleCancel} onClick={closeOnBackdrop}>
      <div className={styles.body}>
        <header className={styles.head}>
          <div>
            <h3 id="case-drawer-title"><code>{diff.evalCase.name}</code></h3>
            {diff.evalCase.description === "" ? null : <p className={styles.description}>{diff.evalCase.description}</p>}
            {diff.evalCase.tags.length === 0
              ? null
              : <ul className={styles.tags}>{diff.evalCase.tags.map((tag: string): JSX.Element => <li key={tag}>{tag}</li>)}</ul>}
          </div>
          <Button autoFocus onClick={onClose}>닫기</Button>
        </header>
        {/* 회귀와 개선 칸 수는 아래 숫자 칸이 알려요 */}
        {diff.before === null ? <p className={styles.banner} data-change={CellChange.NEW}>기준 결과에 없던 사례예요</p> : null}
        <dl className={styles.counters}>
          <div><dt>채점 통과</dt><dd>{diff.gatesPassed}/{diff.gatesTotal}</dd></div>
          <div><dt>항목 평균</dt><dd>{valueText(diff.axisMean, MetricUnit.SCORE)}</dd></div>
          <div><dt>회귀</dt><dd data-change={diff.regressed > 0 ? CellChange.REGRESSED : undefined}>▼{diff.regressed}</dd></div>
          <div><dt>개선</dt><dd data-change={diff.improved > 0 ? CellChange.IMPROVED : undefined}>▲{diff.improved}</dd></div>
        </dl>
        <div className={styles.outputs}>
          <CaseOutput label={`기준 ${baselineLabel}의 답`} text={diff.before?.output ?? ""} />
          <CaseOutput label={`후보 ${candidateLabel}의 답`} text={diff.evalCase.output} />
        </div>
        <div className={styles.lists}>
          <CaseCellList title={`채점기 결과 · ${baselineLabel} → ${candidateLabel}`} diff={diff} kind={ColumnKind.GATE} />
          <CaseCellList title={`항목별 등급 · ${baselineLabel} → ${candidateLabel}`} diff={diff} kind={ColumnKind.AXIS} />
        </div>
        <ChangedCells diff={diff} />
        <FailedGraders diff={diff} />
      </div>
    </dialog>
  );
}
