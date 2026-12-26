import type { JSX } from "react";

import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export function Typing({ text }: { readonly text: string }): JSX.Element {
  return (
    <span className={styles.typing}>
      <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
      {text}
    </span>
  );
}
