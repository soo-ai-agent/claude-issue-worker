import type { UseQueryResult } from "@tanstack/react-query";

import { useGetImpact } from "@/features/impact/hooks/use-get-impact";
import type { Impact } from "@/features/impact/types/impact";

export type ImpactSectionView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // 테스터가 영향 범위를 올리지 않았다
  | { readonly status: "none" }
  | { readonly status: "success"; readonly impact: Impact };

export function useImpactSection(pr: number, isOpen: boolean): ImpactSectionView {
  const impactQuery: UseQueryResult<Impact | null, Error> = useGetImpact(pr, isOpen);
  if (impactQuery.isPending) {
    return { status: "pending" };
  }
  if (impactQuery.isLoadingError) {
    return { status: "error", error: impactQuery.error };
  }
  return impactQuery.data === null ? { status: "none" } : { status: "success", impact: impactQuery.data };
}
