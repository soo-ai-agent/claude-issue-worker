import type { JSX } from "react";
import { Link, useLocation } from "react-router";

import { Button } from "@/components/ui/button";
import { TOKEN_PATH } from "@/config/paths";
import { canTokenHelp, getErrorMessage } from "@/lib/error-message";
import styles from "./query-notice.module.css";

interface QueryErrorNoticeProps {
  error: Error;
  retry?: () => void;
}

export function QueryErrorNotice({ error, retry }: QueryErrorNoticeProps): JSX.Element {
  const isTokenScreen: boolean = useLocation().pathname === TOKEN_PATH;
  return (
    <p className={styles.error} role="alert">
      {getErrorMessage(error)} {canTokenHelp(error) && !isTokenScreen ? <Link to={TOKEN_PATH}>토큰 다시 넣기</Link> : <></>} {retry !== undefined ? <Button onClick={retry}>다시 시도</Button> : <></>}
    </p>
  );
}
