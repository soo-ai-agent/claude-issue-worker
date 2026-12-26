import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testFileOptions } from "@/lib/github/tests";

/** 마지막 결과와 함께 올린 글 파일입니다. 결과가 바뀌면(at) 다시 읽어요. */
export function useGetTestFile(pr: number | null, at: string, name: string): UseQueryResult<string | null, Error> {
  return useQuery(testFileOptions(pr, at, name));
}
