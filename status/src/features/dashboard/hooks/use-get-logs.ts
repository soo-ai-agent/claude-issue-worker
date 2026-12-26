import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { logFilesOptions } from "@/lib/github/logs";
import type { LogList } from "@/types/log-list";

export function useGetLogs(): UseQueryResult<LogList, Error> {
  return useQuery(logFilesOptions());
}
