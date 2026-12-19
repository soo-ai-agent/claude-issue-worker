import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchTestFile, fetchTestResult, testQueryKeys } from "@/api/tests";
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

/** 마지막 결과와 함께 올린 글 파일입니다. 결과가 바뀌면(at) 다시 읽어요. */
export function useGetTestFile(pr: number | null, at: string, name: string): UseQueryResult<string | null, Error> {
  return useQuery({
    queryKey: testQueryKeys.file(pr ?? 0, at, name),
    queryFn: () => fetchTestFile(pr ?? 0, name),
    enabled: pr !== null,
    staleTime: Infinity,
  });
}
