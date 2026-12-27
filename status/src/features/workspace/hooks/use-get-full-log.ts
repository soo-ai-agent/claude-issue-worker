import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fullLogOptions } from "@/lib/github/workspace";

export function useGetFullLog(
  name: string,
  threadId: string,
  run: number,
  isEnabled: boolean,
): UseQueryResult<string | null, Error> {
  return useQuery(fullLogOptions(name, threadId, run, isEnabled));
}
