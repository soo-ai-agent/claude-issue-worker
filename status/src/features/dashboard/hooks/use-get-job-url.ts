import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { jobUrlOptions } from "@/lib/github/issue";

export function useGetJobUrl(runId: number | null): UseQueryResult<string, Error> {
  return useQuery(jobUrlOptions(runId));
}
