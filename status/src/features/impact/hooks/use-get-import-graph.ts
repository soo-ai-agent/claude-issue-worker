import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { importGraphOptions } from "@/features/impact/api/import-graph";
import type { ImportGraph } from "@/features/impact/types/import-graph";

export function useGetImportGraph(pr: number | null): UseQueryResult<ImportGraph | null, Error> {
  return useQuery(importGraphOptions(pr));
}
