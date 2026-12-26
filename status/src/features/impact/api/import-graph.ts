import { queryOptions } from "@tanstack/react-query";

import { STALE_MS } from "@/config/refresh-interval";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import { importGraphOfText } from "@/features/impact/utils/import-graph";
import { fetchLatestTestedPr, fetchTestGraph, testQueryKeys } from "@/lib/github/tests";

/**
 * PR 의 저장소 전체 import 표(graph.json) 조회의 옵션입니다. 테스터가 올리지 않았거나 형식이 다르면 null 이에요. PR 이 없으면 읽지 않아요.
 * 테스터가 다시 돌 때만 바뀌므로, 화면을 다시 열거나 「다시 읽기」를 누를 때 새로 읽어요.
 */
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

/** 테스터가 결과를 올려 둔 PR 가운데 번호가 가장 큰 것 조회의 옵션입니다. 그 PR 의 import 표를 빌려 봐요. 없으면 null 이에요. */
export function latestTestedPrOptions(isEnabled: boolean) {
  return queryOptions({ queryKey: testQueryKeys.latestPr, queryFn: fetchLatestTestedPr, enabled: isEnabled, staleTime: STALE_MS.latestTestedPr });
}
