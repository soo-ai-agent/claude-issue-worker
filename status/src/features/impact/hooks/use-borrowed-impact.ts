import type { UseQueryResult } from "@tanstack/react-query";

import { useGetLatestTestedPr } from "@/features/impact/hooks/use-get-latest-tested-pr";

export type BorrowedImpactView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // 빌려 볼 PR 의 번호. 테스터가 결과를 올린 PR 이 없으면 null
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
