import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchTestFile, testQueryKeys } from "@/api/tests";

/** 마지막 결과와 함께 올린 글 파일입니다. 결과가 바뀌면(at) 다시 읽어요. */
export function useGetTestFile(pr: number | null, at: string, name: string): UseQueryResult<string | null, Error> {
  return useQuery({
    queryKey: testQueryKeys.file(pr ?? 0, at, name),
    queryFn: () => fetchTestFile(pr ?? 0, name),
    enabled: pr !== null,
    staleTime: Infinity,
  });
}
