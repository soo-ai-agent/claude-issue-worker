import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { type GitHubTest, githubTestOptions } from "@/lib/github/setup";

/** 토큰으로 GitHub 에 닿아 봅니다. 언제 다시 확인하는지는 조회 옵션(githubTestOptions)에 있어요. */
export function useGetGitHubTest(): UseQueryResult<GitHubTest, Error> {
  return useQuery(githubTestOptions());
}
