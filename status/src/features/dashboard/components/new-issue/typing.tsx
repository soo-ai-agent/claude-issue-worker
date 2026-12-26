import type { JSX } from "react";

import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

/** Claude 가 답하는 중임을 움직이는 점과 글로 알립니다. */
export function Typing({ text }: { readonly text: string }): JSX.Element {
  return (
    <span className={styles.typing}>
      <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
      {text}
    </span>
  );
}
