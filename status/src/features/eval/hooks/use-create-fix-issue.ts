import { type UseMutationResult, useMutation } from "@tanstack/react-query";

import { fetchEvalFailures } from "@/features/eval/api/eval";
import { fixIssueOf } from "@/features/eval/utils/eval";
import { createIssue } from "@/lib/github/issue";
import type { Issue } from "@/types/github/issue";

async function requestFixIssue(skill: string): Promise<Issue> {
  const failureLog: string = await fetchEvalFailures(skill);
  if (failureLog === "") {
    throw new Error(`results/${skill}/failures.md 가 없어요`);
  }
  return createIssue(fixIssueOf(skill, failureLog));
}

export function useCreateFixIssue(): UseMutationResult<Issue, Error, string> {
  return useMutation({ mutationFn: requestFixIssue });
}
