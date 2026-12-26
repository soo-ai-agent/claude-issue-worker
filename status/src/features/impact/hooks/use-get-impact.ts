import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { impactOptions } from "@/features/impact/api/impact";
import type { Impact } from "@/features/impact/types/impact";

/** PR 의 「영향 범위」(impact.json)입니다. 테스터가 올리지 않았거나 형식이 다르면 null 이에요. */
export function useGetImpact(pr: number, isOpen: boolean): UseQueryResult<Impact | null, Error> {
  return useQuery(impactOptions(pr, isOpen));
}
