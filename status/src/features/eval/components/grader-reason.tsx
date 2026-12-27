import { MarkdownView } from "@/components/ui/markdown";
import styles from "./case-drawer.module.css";
import type { EvalGrader } from "@/features/eval/types";

export function GraderReason({ grader }: { grader: EvalGrader }) {
  return (
    <>
      {grader.explanation === "" ? (
        <p className={styles.muted}>채점 모델이 남긴 근거가 없어요.</p>
      ) : (
        <div className={styles.reasonText}>
          <MarkdownView text={grader.explanation} compact />
        </div>
      )}
      {grader.rubric === "" ? null : (
        <div className={styles.rubric}>
          <span className={styles.rubricLabel}>채점 기준</span>
          <MarkdownView text={grader.rubric} compact />
        </div>
      )}
    </>
  );
}
