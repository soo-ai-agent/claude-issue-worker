import { QueryClientProvider } from "@tanstack/react-query";
import type { JSX, ReactNode } from "react";

import { queryClient } from "@/lib/query-client";

/** 모든 화면이 쓰는 전역 설정을 한 번 깝니다. 지금은 서버 캐시 하나예요. */
export function AppProvider({ children }: { readonly children: ReactNode }): JSX.Element {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
