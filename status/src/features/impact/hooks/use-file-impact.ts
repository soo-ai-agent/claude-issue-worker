import type { UseQueryResult } from "@tanstack/react-query";

import { useGetImportGraph } from "@/features/impact/hooks/use-get-import-graph";
import type { ImportGraph } from "@/features/impact/types/import-graph";

export type FileImpactView =
  // 표를 읽을 PR 이 없다
  | { readonly status: "no-pr" }
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // 테스터가 표를 올리지 않았다
  | { readonly status: "none" }
  // 저장소가 커서 표를 싣지 못했다. scanned 는 훑은 JS/TS 파일 수
  | { readonly status: "too-large"; readonly scanned: number }
  | { readonly status: "success"; readonly graph: ImportGraph };

export function useFileImpact(pr: number | null): FileImpactView {
  const graphQuery: UseQueryResult<ImportGraph | null, Error> = useGetImportGraph(pr);
  if (pr === null) {
    return { status: "no-pr" };
  }
  if (graphQuery.isPending) {
    return { status: "pending" };
  }
  if (graphQuery.isLoadingError) {
    return { status: "error", error: graphQuery.error };
  }
  if (graphQuery.data === null) {
    return { status: "none" };
  }
  if (graphQuery.data.tooLarge) {
    return { status: "too-large", scanned: graphQuery.data.scanned };
  }
  return { status: "success", graph: graphQuery.data };
}
