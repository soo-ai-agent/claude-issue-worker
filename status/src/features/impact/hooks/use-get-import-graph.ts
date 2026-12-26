import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { importGraphOptions } from "@/features/impact/api/import-graph";
import type { ImportGraph } from "@/features/impact/types/import-graph";

/** PR 의 저장소 전체 import 표(graph.json)입니다. 테스터가 올리지 않았거나 형식이 다르면 null 이에요. PR 이 없으면 읽지 않아요. */
export function useGetImportGraph(pr: number | null): UseQueryResult<ImportGraph | null, Error> {
  return useQuery(importGraphOptions(pr));
}
