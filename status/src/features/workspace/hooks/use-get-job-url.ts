import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { runUrl } from "@/config/dashboard";
import { jobUrlOptions } from "@/lib/github/issue";

export function useGetJobUrl(runId: number | null): string | undefined {
  const jobUrlQuery: UseQueryResult<string, Error> = useQuery(jobUrlOptions(runId));
  return runId === null ? undefined : jobUrlQuery.data ?? runUrl(runId);
}
