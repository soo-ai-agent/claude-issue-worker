import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testSourcesOptions } from "@/lib/github/tests";

export function useGetTestSources(paths: readonly string[]): UseQueryResult<(readonly [string, string | null])[], Error> {
  return useQuery(testSourcesOptions(paths));
}
