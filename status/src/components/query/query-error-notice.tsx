import type { JSX } from "react";
import { Link, useLocation } from "react-router-dom";

import { TOKEN_PATH } from "@/config/dashboard";
import { getErrorMessage, isRateLimit, isRefusal, isServerFailure } from "@/lib/error";
import styles from "@styles/components/query/query-notice.module.css";

export function QueryErrorNotice({ error }: { error: Error }): JSX.Element {
  // 토큰 화면에서는 바로 위에 토큰 칸이 있다. 제자리로 가는 링크는 눌러도 아무 일이 없어 뺀다
  const isTokenScreen: boolean = useLocation().pathname === TOKEN_PATH;
  // 토큰을 다시 넣어도 낫지 않는 오류에는 링크를 붙이지 않는다
  const canTokenHelp: boolean = !isRefusal(error) && !isRateLimit(error) && !isServerFailure(error);
  return (
    <p className={styles.error} role="alert">
      {getErrorMessage(error)} {canTokenHelp && !isTokenScreen ? <Link to={TOKEN_PATH}>토큰 다시 넣기</Link> : null}
    </p>
  );
}
