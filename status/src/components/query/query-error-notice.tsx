import type { JSX } from "react";
import { Link, useLocation } from "react-router";

import { canTokenHelp, getErrorMessage } from "@/lib/error-message";
import styles from "./query-notice.module.css";

export function QueryErrorNotice({ error }: { error: Error }): JSX.Element {
  const isTokenScreen: boolean = useLocation().pathname === "/token";
  return (
    <p className={styles.error} role="alert">
      {getErrorMessage(error)} {canTokenHelp(error) && !isTokenScreen ? <Link to="/token">토큰 다시 넣기</Link> : <></>}
    </p>
  );
}
