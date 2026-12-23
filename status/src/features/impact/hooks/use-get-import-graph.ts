import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchTestGraph, testQueryKeys } from "@/api/tests";
import { STALE_MS } from "@/config/dashboard";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import { importGraphOfText } from "@/features/impact/utils/import-graph";

/**
 * PR 의 저장소 전체 import 표(graph.json)입니다. 테스터가 올리지 않았거나 형식이 다르면 null 이에요. PR 이 없으면 읽지 않아요.
 * 테스터가 다시 돌 때만 바뀌므로, 화면을 다시 열거나 「다시 읽기」를 누를 때 새로 읽어요.
 */
export function useGetImportGraph(pr: number | null): UseQueryResult<ImportGraph | null, Error> {
  return useQuery({
    queryKey: testQueryKeys.graph(pr ?? 0),
    queryFn: async (): Promise<ImportGraph | null> => {
      const text: string | null = await fetchTestGraph(pr ?? 0);
      return text === null ? null : importGraphOfText(text);
    },
    enabled: pr !== null,
    staleTime: STALE_MS.importGraph,
  });
}
