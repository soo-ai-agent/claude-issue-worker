import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { impactOptions } from "@/features/impact/api/impact";
import type { Impact } from "@/features/impact/types/impact";

export function useGetImpact(pr: number, isOpen: boolean): UseQueryResult<Impact | null, Error> {
  return useQuery(impactOptions(pr, isOpen));
}
