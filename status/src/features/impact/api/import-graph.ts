import { queryOptions } from "@tanstack/react-query";

import { STALE_MS } from "@/config/refresh-interval";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import { importGraphOfText } from "@/features/impact/utils/import-graph";
import { fetchLatestTestedPr, fetchTestGraph, testQueryKeys } from "@/lib/github/tests";

export function importGraphOptions(pr: number | null) {
  return queryOptions({
    queryKey: testQueryKeys.graph(pr ?? 0),
    queryFn: async (): Promise<ImportGraph | null> => {
      const text: string | null = await fetchTestGraph(pr ?? 0);
      return text === null ? null : importGraphOfText(text);
    },
    enabled: pr !== null,
    staleTime: STALE_MS.importGraph,
  });
}

export function latestTestedPrOptions(isEnabled: boolean) {
  return queryOptions({ queryKey: testQueryKeys.latestPr, queryFn: fetchLatestTestedPr, enabled: isEnabled, staleTime: STALE_MS.latestTestedPr });
}
