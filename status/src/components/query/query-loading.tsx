import type { JSX } from "react";

import styles from "@styles/components/query/query-notice.module.css";

/** 처음 읽는 동안 보이는 한 줄입니다. 무엇을 읽는지 label 로 알려 줄 수 있어요. */
export function QueryLoading({ label = "불러오는 중이에요…" }: { label?: string }): JSX.Element {
  return (
    <p className={styles.loading} role="status">
      <span className={styles.spinner} aria-hidden="true" />
      {label}
    </p>
  );
}
