import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testSourcesOptions } from "@/lib/github/tests";

/** 기본 브랜치의 테스트 파일들의 글입니다. 읽지 못한 파일은 null 이에요. 경로가 없으면 읽지 않아요. */
export function useGetTestSources(paths: readonly string[]): UseQueryResult<(readonly [string, string | null])[], Error> {
  return useQuery(testSourcesOptions(paths));
}
