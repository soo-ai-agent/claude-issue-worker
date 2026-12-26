import { QueryClientProvider } from "@tanstack/react-query";
import { type JSX, type ReactNode } from "react";

import { queryClient } from "@/lib/query-client";
import { MenuFoldProvider } from "@/stores/menu-fold";
import { ThemeProvider } from "@/stores/theme";

/** 모든 화면이 쓰는 전역 설정(화면 테마, 메뉴 접힘, 서버 캐시)을 한 번 깝니다. */
export function AppProvider({ children }: { children: ReactNode }): JSX.Element {
  return (
    <ThemeProvider>
      <MenuFoldProvider>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </MenuFoldProvider>
    </ThemeProvider>
  );
}
