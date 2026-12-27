import { latestTestedPrOptions } from "@/features/impact/api/import-graph";
import { useQuery } from "@tanstack/react-query";

export type BorrowedImpactView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; pr: number | null };

export function useBorrowedImpact(): BorrowedImpactView {
  const latestPrQuery = useQuery(latestTestedPrOptions(true));
  if (latestPrQuery.isPending) {
    return { status: "pending" };
  }
  if (latestPrQuery.isLoadingError) {
    return { status: "error", error: latestPrQuery.error };
  }
  return { status: "success", pr: latestPrQuery.data };
}
