import { type JSX } from "react";
import { RouterProvider } from "react-router-dom";

import { AppProvider } from "./provider";
import { router } from "./router";

/** 전역 Provider 안에 라우터 하나를 넣습니다. 문서 설명(<meta>)은 React 가 <head> 로 올려 그려요. */
export function App(): JSX.Element {
  return (
    <AppProvider>
      <meta name="description" content="GitHub Actions 로 도는 Claude Code 에이전트의 작업을 지켜보고 다루는 대시보드예요." />
      <RouterProvider router={router} />
    </AppProvider>
  );
}
