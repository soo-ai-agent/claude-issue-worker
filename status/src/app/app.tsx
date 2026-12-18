import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { JSX } from "react";
import { RouterProvider } from "react-router-dom";

import { ApiError } from "@/api/common/api-error";
import { router } from "@/app/router";

function logUnknownError(error: Error): void {
  if (!(error instanceof ApiError)) {
    console.error(error);
  }
}

const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: logUnknownError }),
  // 15초마다 다시 읽으므로 실패한 요청을 따로 되풀이하지 않는다
  defaultOptions: { queries: { retry: false } },
});

export function App(): JSX.Element {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
