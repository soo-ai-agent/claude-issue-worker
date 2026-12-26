import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { logTextOptions } from "@/lib/github/logs";

export function useGetLogText(path: string): UseQueryResult<string, Error> {
  return useQuery(logTextOptions(path));
}
