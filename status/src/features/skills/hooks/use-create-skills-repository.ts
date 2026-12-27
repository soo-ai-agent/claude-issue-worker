import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { createSkillsRepository, sharedSkillsQueryKeys } from "@/features/skills/api/shared-skills";

export function useCreateSkillsRepository(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();

  function reloadRepository(_data: void | undefined, _error: Error | null, repo: string) {
    return queryClient.invalidateQueries({ queryKey: sharedSkillsQueryKeys.all(repo) });
  }

  return useMutation({ mutationFn: createSkillsRepository, onSettled: reloadRepository });
}
