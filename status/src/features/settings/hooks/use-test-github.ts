import { type UseMutationResult, useMutation } from "@tanstack/react-query";

import { type GitHubTest, testGitHub } from "@/api/setup";

/** 누를 때만 GitHub 에 닿아 봅니다. */
export function useTestGitHub(): UseMutationResult<GitHubTest, Error, void> {
  return useMutation({ mutationFn: testGitHub });
}
