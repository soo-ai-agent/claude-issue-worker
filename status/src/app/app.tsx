// 대시보드의 맨 바깥. 모든 화면이 함께 쓰는 것(테마, 메뉴 접기, 받은 자료 보관)으로 감싸고 주소에 맞는 화면을 그린다
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";

import { ApiError } from "@/lib/api-error";
import { MenuFoldProvider } from "@/stores/menu-fold";
import { ThemeProvider } from "@/stores/theme";
import { router } from "./router";

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: printUnknownError }),
  defaultOptions: { queries: { retry: false } },
});

// GitHub 이 거절한 것은 화면이 알려 주므로, 그 밖의 뜻밖의 오류만 브라우저 콘솔에 남긴다
function printUnknownError(error: Error) {
  if (!(error instanceof ApiError)) {
    console.error(error);
  }
}

export function App() {
  return (
    <ThemeProvider>
      <MenuFoldProvider>
        <QueryClientProvider client={queryClient}>
          <meta
            name="description"
            content="GitHub Actions 로 도는 Claude Code 에이전트의 작업을 지켜보고 다루는 대시보드예요."
          />
          <RouterProvider router={router} />
        </QueryClientProvider>
      </MenuFoldProvider>
    </ThemeProvider>
  );
}
