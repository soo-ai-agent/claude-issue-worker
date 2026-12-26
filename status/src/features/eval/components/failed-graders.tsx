import type { JSX } from "react";

import { GraderReason } from "@/features/eval/components/grader-reason";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import { failedGradersOf } from "@/features/eval/utils/case-detail";
import { cellText } from "@/features/eval/utils/cell";
import styles from "./case-drawer.module.css";

/** 바뀌지 않았지만 지금 실패한 채점기입니다. 왜 실패했는지가 궁금하므로 근거를 함께 보여요. */
export function FailedGraders({ diff }: { readonly diff: CaseDiff }): JSX.Element {
  const failed: EvalGrader[] = failedGradersOf(diff);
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
              <span className={styles.chip} data-failed="true">{cellText({ kind: ColumnKind.GATE, name: grader.name, criterion: grader.criterion }, grader.passRate, grader.runs)}</span>
            </div>
            <GraderReason grader={grader} />
          </li>
        ))}
      </ul>
    </section>
  );
}
