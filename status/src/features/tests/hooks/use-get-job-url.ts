import { useQuery } from "@tanstack/react-query";

import { getRunUrl } from "@/config/dashboard";
import { jobUrlOptions } from "@/lib/github/issue";

export function useGetJobUrl(runId: number | null): string | undefined {
  const jobUrlQuery = useQuery(jobUrlOptions(runId));
  return runId === null ? undefined : (jobUrlQuery.data ?? getRunUrl(runId));
}
