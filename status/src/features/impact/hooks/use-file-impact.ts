import type { UseQueryResult } from "@tanstack/react-query";

import { useGetImportGraph } from "@/features/impact/hooks/use-get-import-graph";
import type { ImportGraph } from "@/features/impact/types/import-graph";

export type FileImpactView =
  | { readonly status: "no-pr" }
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "none" }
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
