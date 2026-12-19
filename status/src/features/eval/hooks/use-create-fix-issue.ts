import { type UseMutationResult, useMutation } from "@tanstack/react-query";

import { fetchEvalFailures } from "@/api/eval";
import { createIssue } from "@/api/issue";
import { fixIssueOf } from "@/features/eval/utils/eval";
import type { Issue } from "@/types/github";

/** 기록 브랜치의 실패 로그를 읽어, 스킬을 고치게 하는 이슈를 만듭니다. claude 라벨이 붙어 이슈 자동화가 맡습니다. */
export function useCreateFixIssue(): UseMutationResult<Issue, Error, string> {
  return useMutation({
    mutationFn: async (skill: string): Promise<Issue> => {
      const failureLog: string = await fetchEvalFailures(skill);
      if (failureLog === "") {
        throw new Error(`results/${skill}/failures.md 가 없어요`);
      }
      return createIssue(fixIssueOf(skill, failureLog));
    },
  });
}
