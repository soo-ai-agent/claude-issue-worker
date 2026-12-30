import { useMutation, useQueryClient } from "@tanstack/react-query";

import { saveSkillChange } from "@/features/skills/api/save-skill-change";
import { skillPullsOptions } from "@/features/skills/api/shared-skills";
import type { SkillChange } from "@/features/skills/types";

export function useChangeSharedSkill() {
  const queryClient = useQueryClient();

  function reloadPulls(_url: string | undefined, _error: Error | null, change: SkillChange) {
    return queryClient.invalidateQueries({ queryKey: skillPullsOptions(change.repo).queryKey });
  }

  return useMutation({ mutationFn: saveSkillChange, onSettled: reloadPulls });
}
