import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchRepoSurvey, testQueryKeys } from "@/api/tests";
import { STALE_MS } from "@/config/dashboard";
import type { RepoSurvey } from "@/features/tests/utils/tester-setup";

export function useGetRepoSurvey(): UseQueryResult<RepoSurvey | null, Error> {
  // 한 화면의 두 곳이 함께 읽으므로, 파일 목록을 잠깐 사이에 다시 받지 않게 한다
  return useQuery({ queryKey: testQueryKeys.survey, queryFn: fetchRepoSurvey, staleTime: STALE_MS.repoSurvey });
}
