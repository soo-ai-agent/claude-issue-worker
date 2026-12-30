import { Link, isRouteErrorResponse, useRouteError } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { HOME_PATH } from "@/config/paths";
import { ApiError } from "@/lib/api-error";
import styles from "@/components/query/query-notice.module.css";

export function RouteError() {
  const error: unknown = useRouteError();
  // GitHub 요청이 실패한 것만 그 까닭을 알린다. 화면 파일을 받지 못한 것 같은 나머지는 새로 고치게 한다
  if (error instanceof ApiError) {
    return <QueryErrorNotice error={error} />;
  }
  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <p className={styles.error} role="alert">
        이 주소에 맞는 화면이 없어요. <Link to={HOME_PATH}>홈으로 가기</Link>
      </p>
    );
  }
  return (
    <p className={styles.error} role="alert">
      화면을 그리지 못했어요. 새로 고쳐 주세요. <Link to={HOME_PATH}>홈으로 가기</Link>
    </p>
  );
}
