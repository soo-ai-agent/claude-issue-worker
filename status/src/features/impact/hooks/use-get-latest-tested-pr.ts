import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchLatestTestedPr, testQueryKeys } from "@/api/tests";
import { STALE_MS } from "@/config/dashboard";

/** 테스터가 결과를 올려 둔 PR 가운데 번호가 가장 큰 것입니다. 기본 브랜치에는 제 PR 이 없어 그 PR 의 표를 빌려 봐요. 없으면 null 이에요. */
export function useGetLatestTestedPr(isEnabled: boolean): UseQueryResult<number | null, Error> {
  return useQuery({ queryKey: testQueryKeys.latestPr, queryFn: fetchLatestTestedPr, enabled: isEnabled, staleTime: STALE_MS.latestTestedPr });
}
