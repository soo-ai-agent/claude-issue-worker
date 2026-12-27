import { Link, useLocation } from "react-router-dom";

import { TOKEN_PATH } from "@/config/paths";
import { getErrorMessage, isRateLimit, isRefusal, isServerFailure } from "@/lib/error-message";
import styles from "./query-notice.module.css";

export function QueryErrorNotice({ error }: { error: Error }) {
  const isTokenScreen = useLocation().pathname === TOKEN_PATH;
  // 토큰을 다시 넣으면 나을 수 있는 실패인지
  const canTokenHelp = !isRefusal(error) && !isRateLimit(error) && !isServerFailure(error);
  return (
    <p className={styles.error} role="alert">
      {getErrorMessage(error)}{" "}
      {canTokenHelp && !isTokenScreen && <Link to={TOKEN_PATH}>토큰 다시 넣기</Link>}
    </p>
  );
}
