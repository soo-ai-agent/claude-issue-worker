import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testSourcesOptions } from "@/lib/github/tests";

export function useGetTestSources(
  paths: string[],
): UseQueryResult<[string, string | null][], Error> {
  return useQuery(testSourcesOptions(paths));
}
