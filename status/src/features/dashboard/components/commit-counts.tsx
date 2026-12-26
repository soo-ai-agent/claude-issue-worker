import type { JSX } from "react";

import styles from "@/features/dashboard/components/commit-page.module.css";

/** 더한 줄 수와 뺀 줄 수를 나란히 그립니다. */
export function CommitCounts({ additions, deletions }: { readonly additions: number; readonly deletions: number }): JSX.Element {
  return (
    <span className={styles.counts}>
      <span className={styles.added} aria-label={`${additions}줄 더함`}>+{additions}</span>
      <span className={styles.deleted} aria-label={`${deletions}줄 뺌`}>−{deletions}</span>
    </span>
  );
}
