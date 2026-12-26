import { QueryCache, QueryClient } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-error";

function printUnknownError(error: Error): void {
  if (!(error instanceof ApiError)) {
    console.error(error);
  }
}

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: printUnknownError }),
  defaultOptions: { queries: { retry: false } },
});
