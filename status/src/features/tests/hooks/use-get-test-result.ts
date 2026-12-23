import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchTestResult, testQueryKeys } from "@/api/tests";
import { RELOAD_INTERVAL_MS } from "@/config/dashboard";
import type { TestResult } from "@/features/tests/types/tests";

/** PR 의 마지막 테스트 결과(result.json)입니다. */
export function useGetTestResult(pr: number | null): UseQueryResult<TestResult | null, Error> {
  return useQuery({
    queryKey: testQueryKeys.result(pr ?? 0),
    queryFn: () => fetchTestResult(pr ?? 0),
    enabled: pr !== null,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}
