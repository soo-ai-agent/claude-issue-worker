import { QueryClientProvider } from "@tanstack/react-query";
import { type JSX, type ReactNode } from "react";

import { queryClient } from "@/lib/query-client";
import { MenuFoldProvider } from "@/stores/menu-fold";
import { ThemeProvider } from "@/stores/theme";

export function AppProvider({ children }: { children: ReactNode }): JSX.Element {
  return (
    <ThemeProvider>
      <MenuFoldProvider>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </MenuFoldProvider>
    </ThemeProvider>
  );
}
