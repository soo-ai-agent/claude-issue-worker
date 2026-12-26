import type { JSX } from "react";

import styles from "./query-notice.module.css";

export function QueryLoading({ label = "불러오는 중이에요…" }: { label?: string }): JSX.Element {
  return (
    <p className={styles.loading} role="status">
      <span className={styles.spinner} aria-hidden="true" />
      {label}
    </p>
  );
}
