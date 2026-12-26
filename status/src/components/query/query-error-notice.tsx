import type { JSX } from "react";
import { Link, useLocation } from "react-router-dom";

import { TOKEN_PATH } from "@/config/paths";
import { getErrorMessage, isRateLimit, isRefusal, isServerFailure } from "@/lib/error-message";
import styles from "./query-notice.module.css";

export function QueryErrorNotice({ error }: { error: Error }): JSX.Element {
  const isTokenScreen: boolean = useLocation().pathname === TOKEN_PATH;
  const canTokenHelp: boolean = !isRefusal(error) && !isRateLimit(error) && !isServerFailure(error);
  return (
    <p className={styles.error} role="alert">
      {getErrorMessage(error)} {canTokenHelp && !isTokenScreen ? <Link to={TOKEN_PATH}>토큰 다시 넣기</Link> : null}
    </p>
  );
}
