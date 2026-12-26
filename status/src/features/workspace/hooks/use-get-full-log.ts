import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fullLogOptions } from "@/lib/github/workspace";

/** 끝난 차례의 기록은 바뀌지 않으니 펼쳤을 때 한 번만 읽습니다. */
export function useGetFullLog(name: string, threadId: string, run: number, isEnabled: boolean): UseQueryResult<string | null, Error> {
  return useQuery(fullLogOptions(name, threadId, run, isEnabled));
}
