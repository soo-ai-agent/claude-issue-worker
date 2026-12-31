import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { CheckRun } from "@/types/github/check-run";
import { checksOptions } from "@/features/dashboard/api/pull-request";

export function useGetChecks(sha: string): UseQueryResult<CheckRun[], Error> {
  return useQuery(checksOptions(sha));
}
