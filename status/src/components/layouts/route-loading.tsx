import { type JSX } from "react";

/**
 * 처음 열 때 화면 코드를 받는 동안 라우터가 그리는 자리입니다. 한순간이라 아무것도 그리지 않아요.
 * 이것이 없으면 React Router 가 HydrateFallback 이 없다고 경고합니다.
 */
export function RouteLoading(): JSX.Element {
  return <></>;
}
