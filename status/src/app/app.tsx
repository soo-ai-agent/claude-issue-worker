import { type JSX } from "react";
import { RouterProvider } from "react-router-dom";

import { AppProvider } from "./provider";
import { router } from "./router";

export function App(): JSX.Element {
  return (
    <AppProvider>
      <meta name="description" content="GitHub Actions 로 도는 Claude Code 에이전트의 작업을 지켜보고 다루는 대시보드예요." />
      <RouterProvider router={router} />
    </AppProvider>
  );
}
