import type { JSX } from "react";
import { Link, useRouteError } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { HOME_PATH } from "@/config/dashboard";
import styles from "@styles/components/query/query-notice.module.css";

export function RouteError(): JSX.Element {
  const error = useRouteError();
  if (error instanceof Error) {
    return <QueryErrorNotice error={error} />;
  }
  return (
    <p className={styles.error} role="alert">
      화면을 그리지 못했어요. 새로 고치거나 홈에서 다시 들어와 주세요. <Link to={HOME_PATH}>홈으로 가기</Link>
    </p>
  );
}
