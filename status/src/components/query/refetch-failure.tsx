import type { JSX } from "react";
import styles from "./query-notice.module.css";

export function RefetchFailure({ isRefetchError }: { isRefetchError: boolean }): JSX.Element {
  if (!isRefetchError) {
    return <></>;
  }
  return (
    <p className={styles.refetchFailure} role="status">
      새로 읽지 못해 마지막으로 읽은 내용을 보여 드려요.
    </p>
  );
}
