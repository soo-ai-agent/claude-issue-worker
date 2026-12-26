import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { createSkillsRepository, sharedSkillsQueryKeys } from "@/features/skills/api/shared-skills";

/** 스킬 저장소를 만듭니다. 끝나면 그 저장소의 것을 다시 읽습니다. */
export function useCreateSkillsRepository(): UseMutationResult<void, Error, string> {
  const queryClient: QueryClient = useQueryClient();

  function reloadRepository(_data: void | undefined, _error: Error | null, repo: string): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: sharedSkillsQueryKeys.all(repo) });
  }

  return useMutation({ mutationFn: createSkillsRepository, onSettled: reloadRepository });
}
