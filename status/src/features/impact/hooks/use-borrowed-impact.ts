import type { UseQueryResult } from "@tanstack/react-query";

import { useGetLatestTestedPr } from "@/features/impact/hooks/use-get-latest-tested-pr";

export type BorrowedImpactView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly pr: number | null };

export function useBorrowedImpact(): BorrowedImpactView {
  const latestPrQuery: UseQueryResult<number | null, Error> = useGetLatestTestedPr(true);
  if (latestPrQuery.isPending) {
    return { status: "pending" };
  }
  if (latestPrQuery.isLoadingError) {
    return { status: "error", error: latestPrQuery.error };
  }
  return { status: "success", pr: latestPrQuery.data };
}
