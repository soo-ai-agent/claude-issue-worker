import type { JSX } from "react";
import { Link } from "react-router-dom";

import { TOKEN_PATH } from "@/config/dashboard";
import { getErrorMessage, isRateLimit, isRefusal } from "@/lib/error";
import styles from "@styles/components/query/query-notice.module.css";

export function QueryErrorNotice({ error }: { error: Error }): JSX.Element {
  return (
    <p className={styles.error} role="alert">
      {getErrorMessage(error)} {isRefusal(error) || isRateLimit(error) ? null : <Link to={TOKEN_PATH}>토큰 다시 넣기</Link>}
    </p>
  );
}
