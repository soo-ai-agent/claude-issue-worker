import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { logTextOptions } from "@/lib/github/logs";

export function useGetLogTexts(paths: readonly string[]): UseQueryResult<string, Error>[] {
  return useQueries({ queries: paths.map((path) => logTextOptions(path)) });
}
