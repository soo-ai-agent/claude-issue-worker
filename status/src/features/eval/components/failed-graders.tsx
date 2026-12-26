import type { JSX } from "react";

import { GraderReason } from "@/features/eval/components/grader-reason";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import { getFailedGraders } from "@/features/eval/utils/case-detail";
import { makeCellText } from "@/features/eval/utils/cell";
import styles from "./case-drawer.module.css";

export function FailedGraders({ diff }: { readonly diff: CaseDiff }): JSX.Element {
  const failed: EvalGrader[] = getFailedGraders(diff);
  if (failed.length === 0) {
    return <></>;
  }
  return (
    <section>
      <h4>통과하지 못한 채점기</h4>
      <ul className={styles.reasons}>
        {failed.map((grader: EvalGrader): JSX.Element => (
          <li key={grader.name}>
            <div className={styles.reasonHead}>
              <code>{grader.name}</code>
              <span className={styles.chip} data-failed="true">{makeCellText({ kind: ColumnKind.GATE, name: grader.name, criterion: grader.criterion }, grader.passRate, grader.runs)}</span>
            </div>
            <GraderReason grader={grader} />
          </li>
        ))}
      </ul>
    </section>
  );
}
