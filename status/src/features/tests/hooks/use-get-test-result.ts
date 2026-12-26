import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testResultOptions } from "@/lib/github/tests";
import type { TestResult } from "@/types/test-result";

/** PR 의 마지막 테스트 결과(result.json)입니다. */
export function useGetTestResult(pr: number | null): UseQueryResult<TestResult | null, Error> {
  return useQuery(testResultOptions(pr));
}
