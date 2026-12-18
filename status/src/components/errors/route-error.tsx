import type { JSX } from "react";
import { useRouteError } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";

export function RouteError(): JSX.Element {
  const error = useRouteError();
  if (error instanceof Error) {
    return <QueryErrorNotice error={error} />;
  }
  return <p role="alert">화면을 그리지 못했어요.</p>;
}
