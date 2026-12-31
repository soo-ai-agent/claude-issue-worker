import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { TestResult } from "@/types/test-result";
import { testResultOptions } from "@/lib/github/tests";

export function useGetTestResult(pr: number | null): UseQueryResult<TestResult | null, Error> {
  return useQuery(testResultOptions(pr));
}
