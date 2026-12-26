import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { checksOptions } from "@/features/dashboard/api/pull-request";
import type { CheckRun } from "@/types/github/check-run";

export function useGetChecks(sha: string): UseQueryResult<readonly CheckRun[], Error> {
  return useQuery(checksOptions(sha));
}
