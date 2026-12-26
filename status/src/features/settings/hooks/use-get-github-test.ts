import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { type GitHubTest, githubTestOptions } from "@/lib/github/setup";

export function useGetGitHubTest(): UseQueryResult<GitHubTest, Error> {
  return useQuery(githubTestOptions());
}
