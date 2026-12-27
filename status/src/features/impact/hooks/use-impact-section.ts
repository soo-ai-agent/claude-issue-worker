import { impactOptions } from "@/features/impact/api/impact";
import { useQuery } from "@tanstack/react-query";
import type { Impact } from "@/features/impact/types";

export type ImpactSectionView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "none" }
  | { status: "success"; impact: Impact };

export function useImpactSection(pr: number, isOpen: boolean): ImpactSectionView {
  const impactQuery = useQuery(impactOptions(pr, isOpen));
  if (impactQuery.isPending) {
    return { status: "pending" };
  }
  if (impactQuery.isLoadingError) {
    return { status: "error", error: impactQuery.error };
  }
  return impactQuery.data === null
    ? { status: "none" }
    : { status: "success", impact: impactQuery.data };
}
