import { useGetLatestTestedPr } from "@/features/impact/hooks/use-get-latest-tested-pr";

export type BorrowedImpactView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; pr: number | null };

export function useBorrowedImpact(): BorrowedImpactView {
  const latestPrQuery = useGetLatestTestedPr(true);
  if (latestPrQuery.isPending) {
    return { status: "pending" };
  }
  if (latestPrQuery.isLoadingError) {
    return { status: "error", error: latestPrQuery.error };
  }
  return { status: "success", pr: latestPrQuery.data };
}
