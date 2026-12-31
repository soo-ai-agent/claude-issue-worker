import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { GitHubTest } from "@/lib/github/setup";
import { githubTestOptions } from "@/lib/github/setup";

export function useGetGithubTest(): UseQueryResult<GitHubTest, Error> {
  return useQuery(githubTestOptions());
}
