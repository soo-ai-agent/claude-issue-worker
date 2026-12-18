import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchFullLog, workspaceQueryKeys } from "@/api/workspace";

/** 끝난 차례의 기록은 바뀌지 않으니 펼쳤을 때 한 번만 읽습니다. */
export function useGetFullLog(
  name: string,
  threadId: string,
  run: number,
  enabled: boolean,
): UseQueryResult<string | null, Error> {
  return useQuery({
    queryKey: workspaceQueryKeys.fullLog(name, threadId, run),
    queryFn: (): Promise<string | null> => fetchFullLog(name, threadId, run),
    enabled: enabled,
    staleTime: Infinity,
  });
}
