import type { JSX } from "react";

import type { Comparison } from "@/features/eval/types/comparison";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import styles from "./eval-board.module.css";

interface CompareWarningsProps {
  readonly candidate: EvalSummary;
  readonly baseline: EvalSummary | null;
  readonly comparison: Comparison;
}

/** 후보 결과가 온전하지 않거나 기준과 견주지 못했으면 그 까닭을 알립니다. */
export function CompareWarnings({ candidate, baseline, comparison }: CompareWarningsProps): JSX.Element {
  return (
    <>
      {candidate.partial ? <p className={styles.warn}><strong>주의</strong>비용 한도나 인증 문제로 일부만 돈 결과예요.</p> : null}
      {baseline === null ? <p className={styles.note}>견줄 기준 결과가 없어 후보만 보여 줘요.</p> : null}
      {baseline !== null && comparison.isBlocked
        ? <p className={styles.warn}><strong>주의</strong>견줄 수 없어요. {baseline.partial ? "기준" : "후보"} 결과가 막음이라 일부 사례만 돌았어요.</p>
        : null}
      {baseline !== null && !comparison.isBlocked && comparison.comparable === null
        ? (
          <p className={styles.warn}>
            <strong>주의</strong>조건이 달라 견주지 않았어요. 기준은 {baseline.model} · 채점 {baseline.judgeModel} · {baseline.runs}회예요.
          </p>
        )
        : null}
    </>
  );
}
