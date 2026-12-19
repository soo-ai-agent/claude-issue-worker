import type { JSX } from "react";

import styles from "@styles/components/query/query-notice.module.css";

export function QueryLoading(): JSX.Element {
  return <p className={styles.loading} role="status">불러오는 중이에요…</p>;
}
