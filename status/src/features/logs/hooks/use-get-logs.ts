import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchLogFiles, logsQueryKeys } from "@/api/logs";
import { STALE_MS } from "@/config/dashboard";
import type { LogList } from "@/features/logs/types/logs";

// 로그는 실행이 끝날 때만 늘어나므로 1분마다면 충분하다. 로그·이슈 화면이 이 한 요청을 같이 쓴다
export function useGetLogs(): UseQueryResult<LogList, Error> {
  return useQuery({ queryKey: logsQueryKeys.list, queryFn: fetchLogFiles, staleTime: STALE_MS.logs, refetchInterval: STALE_MS.logs });
}
