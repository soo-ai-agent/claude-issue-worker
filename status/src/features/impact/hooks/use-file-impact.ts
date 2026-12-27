import { useGetImportGraph } from "@/features/impact/hooks/use-get-import-graph";
import type { ImportGraph } from "@/features/impact/types/import-graph";

export type FileImpactView =
  | { status: "no-pr" }
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "none" }
  | { status: "too-large"; scanned: number }
  | { status: "success"; graph: ImportGraph };

export function useFileImpact(pr: number | null): FileImpactView {
  const graphQuery = useGetImportGraph(pr);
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
