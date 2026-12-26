import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { createSkillsRepository, sharedSkillsQueryKeys } from "@/features/skills/api/shared-skills";

export function useCreateSkillsRepository(): UseMutationResult<void, Error, string> {
  const queryClient: QueryClient = useQueryClient();

  function reloadRepository(_data: void | undefined, _error: Error | null, repo: string): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: sharedSkillsQueryKeys.all(repo) });
  }

  return useMutation({ mutationFn: createSkillsRepository, onSettled: reloadRepository });
}
