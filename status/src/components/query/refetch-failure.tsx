import type { JSX } from "react";

import styles from "@styles/components/query/query-notice.module.css";

/** 받아 둔 값은 있는데 다시 읽기에 실패했을 때 화면 위에 얹는 한 줄입니다. */
export function RefetchFailure({ isRefetchError }: { isRefetchError: boolean }): JSX.Element {
  if (!isRefetchError) {
    return <></>;
  }
  return <p className={styles.refetchFailure} role="status">새로 읽지 못해 마지막으로 읽은 내용을 보여 드려요.</p>;
}
