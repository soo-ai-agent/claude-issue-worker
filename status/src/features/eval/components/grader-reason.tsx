import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import styles from "./case-drawer.module.css";

/** 채점 모델이 남긴 근거와 채점 기준입니다. 둘 다 마크다운일 수 있어요. */
export function GraderReason({ grader }: { readonly grader: EvalGrader }): JSX.Element {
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
