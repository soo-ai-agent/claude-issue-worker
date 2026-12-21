import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchLogText, logsQueryKeys } from "@/api/logs";

/** 올라간 로그는 바뀌지 않으니 한 번만 읽습니다. */
export function useGetLogText(path: string, enabled: boolean = true): UseQueryResult<string, Error> {
  return useQuery({
    queryKey: logsQueryKeys.text(path),
    queryFn: (): Promise<string> => fetchLogText(path),
    enabled: enabled,
    staleTime: Infinity,
  });
}
