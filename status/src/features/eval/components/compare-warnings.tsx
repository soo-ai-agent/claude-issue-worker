import type { Comparison } from "@/features/eval/types/comparison";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import styles from "./eval-board.module.css";

interface CompareWarningsProps {
  candidate: EvalSummary;
  baseline: EvalSummary | null;
  comparison: Comparison;
}

export function CompareWarnings({ candidate, baseline, comparison }: CompareWarningsProps) {
  return (
    <>
      {candidate.partial ? (
        <p className={styles.warn}>
          <strong>주의</strong>비용 한도나 인증 문제로 일부만 돈 결과예요.
        </p>
      ) : null}
      {baseline === null ? (
        <p className={styles.note}>견줄 기준 결과가 없어 후보만 보여 줘요.</p>
      ) : null}
      {baseline !== null && comparison.hasPartialResult ? (
        <p className={styles.warn}>
          <strong>주의</strong>견줄 수 없어요. {baseline.partial ? "기준" : "후보"} 결과가 막음이라
          일부 사례만 돌았어요.
        </p>
      ) : null}
      {baseline !== null &&
      !comparison.hasPartialResult &&
      comparison.comparableBaseline === null ? (
        <p className={styles.warn}>
          <strong>주의</strong>조건이 달라 견주지 않았어요. 기준은 {baseline.model} · 채점{" "}
          {baseline.judgeModel} · {baseline.runs}회예요.
        </p>
      ) : null}
    </>
  );
}
