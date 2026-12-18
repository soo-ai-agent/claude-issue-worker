import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchChecks, pullRequestQueryKeys } from "@/api/pull-request";
import { RELOAD_INTERVAL_MS } from "@/config/dashboard";
import type { CheckRun } from "@/types/github";

export function useGetChecks(sha: string): UseQueryResult<readonly CheckRun[], Error> {
  return useQuery({
    queryKey: pullRequestQueryKeys.checks(sha),
    queryFn: (): Promise<readonly CheckRun[]> => fetchChecks(sha),
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}
