import { QueryCache, QueryClient } from "@tanstack/react-query";

import { ApiError } from "@/api/common/api-error";

function logUnknownError(error: Error): void {
  if (!(error instanceof ApiError)) {
    console.error(error);
  }
}

/** 서버 캐시 client 입니다. 앱 전체에 하나예요. */
export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: logUnknownError }),
  // 15초마다 다시 읽으므로 실패한 요청을 따로 되풀이하지 않는다
  defaultOptions: { queries: { retry: false } },
});
