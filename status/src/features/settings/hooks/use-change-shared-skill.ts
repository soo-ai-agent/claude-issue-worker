import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { type SkillChange, saveSkillChange, sharedSkillsQueryKeys } from "@/api/shared-skills";

/** 스킬 하나를 바꾸는 PR 을 엽니다. 돌려주는 값은 PR 주소입니다. 끝나면 열린 PR 목록을 다시 읽습니다. */
export function useChangeSharedSkill(): UseMutationResult<string, Error, SkillChange> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  return useMutation({
    mutationFn: saveSkillChange,
    onSettled: (_data: string | undefined, _error: Error | null, change: SkillChange): Promise<void> =>
      queryClient.invalidateQueries({ queryKey: sharedSkillsQueryKeys.pulls(change.repo) }),
  });
}
