import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchTestFile, testQueryKeys } from "@/api/tests";
import { RELOAD_INTERVAL_MS } from "@/config/dashboard";
import type { Impact } from "@/features/impact/types/impact";
import { impactOfText } from "@/features/impact/utils/impact";

/**
 * PR 의 「영향 범위」(impact.json)입니다. 테스터가 올리지 않았거나 형식이 다르면 null 이에요.
 * 닫히거나 병합된 PR 은 테스터가 다시 돌지 않으니 한 번만 읽어요.
 */
export function useGetImpact(pr: number, isOpen: boolean): UseQueryResult<Impact | null, Error> {
  return useQuery({
    queryKey: testQueryKeys.impact(pr),
    queryFn: async (): Promise<Impact | null> => {
      const text: string | null = await fetchTestFile(pr, "impact.json");
      return text === null ? null : impactOfText(text);
    },
    refetchInterval: isOpen ? RELOAD_INTERVAL_MS : false,
  });
}
