import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { testSourcesOptions } from "@/lib/github/tests";

export function useGetTestSources(paths: readonly string[]): UseQueryResult<[string, string | null][], Error> {
  return useQuery(testSourcesOptions(paths));
}
