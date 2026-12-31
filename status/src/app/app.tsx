import type { JSX } from "react";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router/dom";

import { ApiError } from "@/lib/api-error";
import { MenuFoldProvider } from "@/stores/menu-fold";
import { ThemeProvider } from "@/stores/theme";
import { router } from "./router";

const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: printUnknownError }),
  defaultOptions: { queries: { retry: false } },
});

function printUnknownError(error: Error): void {
  if (!(error instanceof ApiError)) {
    console.error(error);
  }
}

export function App(): JSX.Element {
  return (
    <ThemeProvider>
      <MenuFoldProvider>
        <QueryClientProvider client={queryClient}>
          <meta name="description" content="GitHub Actions 로 도는 Claude Code 에이전트의 작업을 지켜보고 다루는 대시보드예요." />
          <RouterProvider router={router} />
        </QueryClientProvider>
      </MenuFoldProvider>
    </ThemeProvider>
  );
}
