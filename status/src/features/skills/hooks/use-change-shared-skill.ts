import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { saveSkillChange, skillPullsOptions } from "@/features/skills/api/shared-skills";
import { type SkillChange } from "@/features/skills/types/skill-change";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";

export interface ChangeSharedSkill {
  readonly openPull: (change: SkillChange, onSettled?: () => void) => void;
  readonly state: SkillPullState;
}

export function useChangeSharedSkill(): ChangeSharedSkill {
  const queryClient: QueryClient = useQueryClient();

  function reloadPulls(_url: string | undefined, _error: Error | null, change: SkillChange): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: skillPullsOptions(change.repo).queryKey });
  }

  const saving: UseMutationResult<string, Error, SkillChange> = useMutation({ mutationFn: saveSkillChange, onSettled: reloadPulls });

  function openPull(change: SkillChange, onSettled?: () => void): void {
    saving.mutate(change, { onSettled: onSettled });
  }

  if (saving.isPending) {
    return { openPull: openPull, state: { status: "pending" } };
  }
  if (saving.isError) {
    return { openPull: openPull, state: { status: "error", error: saving.error } };
  }
  if (saving.isSuccess) {
    return { openPull: openPull, state: { status: "success", url: saving.data } };
  }
  return { openPull: openPull, state: { status: "idle" } };
}
