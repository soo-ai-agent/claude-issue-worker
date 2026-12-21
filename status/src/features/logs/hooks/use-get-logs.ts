import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchLogFiles, logsQueryKeys } from "@/api/logs";
import type { LogList } from "@/features/logs/types/logs";

// 로그는 실행이 끝날 때만 늘어나므로 1분마다면 충분하다. 실행·이슈 화면도 이 한 요청을 같이 쓴다
const LOGS_STALE_MS: number = 60 * 1000;

export function useGetLogs(): UseQueryResult<LogList, Error> {
  return useQuery({ queryKey: logsQueryKeys.list, queryFn: fetchLogFiles, staleTime: LOGS_STALE_MS });
}
