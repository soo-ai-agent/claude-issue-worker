import { useMutation, useQueryClient, type QueryClient, type UseMutationResult } from "@tanstack/react-query";

import { openSkillPull } from "@/features/skills/api/save-skill-change";
import { skillPullsOptions } from "@/features/skills/api/shared-skills";
import type { SkillChange } from "@/features/skills/types/skill-change";

export function useChangeSharedSkill(): UseMutationResult<string, Error, SkillChange, unknown> {
  const queryClient: QueryClient = useQueryClient();

  function reloadPulls(_url: string | undefined, _error: Error | null, change: SkillChange): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: skillPullsOptions(change.repo).queryKey });
  }

  return useMutation({ mutationFn: openSkillPull, onSettled: reloadPulls });
}
