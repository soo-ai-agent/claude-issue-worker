import type { JSX } from "react";

import { getErrorMessage } from "@/lib/error";
import styles from "@styles/components/query/query-notice.module.css";

export function QueryErrorNotice({ error }: { error: Error }): JSX.Element {
  return <p className={styles.error} role="alert">{getErrorMessage(error)}</p>;
}
