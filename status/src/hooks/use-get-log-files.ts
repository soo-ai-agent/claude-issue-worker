import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { LogList } from "@/types/log-list";
import { logFilesOptions } from "@/lib/github/logs";

export function useGetLogFiles(): UseQueryResult<LogList, Error> {
  return useQuery(logFilesOptions());
}
