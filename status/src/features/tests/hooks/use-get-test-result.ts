import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testResultOptions } from "@/lib/github/tests";
import type { TestResult } from "@/types/test-result";

export function useGetTestResult(pr: number | null): UseQueryResult<TestResult | null, Error> {
  return useQuery(testResultOptions(pr));
}
