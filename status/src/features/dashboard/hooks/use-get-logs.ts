import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { logFilesOptions } from "@/lib/github/logs";
import type { LogList } from "@/types/log-list";

// 로그 기능(logs)의 조회 hook 과 같은 조회 옵션이다. 캐시를 함께 써서 요청이 늘지 않는다
export function useGetLogs(): UseQueryResult<LogList, Error> {
  return useQuery(logFilesOptions());
}
