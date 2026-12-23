import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { type GitHubTest, setupQueryKeys, testGitHub } from "@/api/setup";

/**
 * 토큰으로 GitHub 에 닿아 봅니다. 화면을 열 때 한 번 확인하고, 그 뒤에는 「다시 확인」(refetch)을 누를 때만 확인해요.
 * 화면을 떠나면 결과를 버려서, 다시 열면 옛 결과 없이 처음부터 확인합니다.
 */
export function useGetGitHubTest(): UseQueryResult<GitHubTest, Error> {
  return useQuery({
    queryKey: setupQueryKeys.githubTest,
    queryFn: testGitHub,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
