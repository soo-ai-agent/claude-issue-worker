import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { saveSkillChange, skillPullsOptions } from "@/features/skills/api/shared-skills";
import { type SkillChange } from "@/features/skills/types/skill-change";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";

export interface ChangeSharedSkill {
  // PR 을 올린다. onSettled 는 성공하든 실패하든 끝나면 부른다(확인 창 닫기)
  readonly open: (change: SkillChange, onSettled?: () => void) => void;
  readonly state: SkillPullState;
}

/** 스킬 하나를 바꾸는 PR 을 엽니다. 끝나면 열린 PR 목록을 다시 읽습니다. */
export function useChangeSharedSkill(): ChangeSharedSkill {
  const queryClient: QueryClient = useQueryClient();

  function reloadPulls(_url: string | undefined, _error: Error | null, change: SkillChange): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: skillPullsOptions(change.repo).queryKey });
  }

  const saving: UseMutationResult<string, Error, SkillChange> = useMutation({ mutationFn: saveSkillChange, onSettled: reloadPulls });

  function open(change: SkillChange, onSettled?: () => void): void {
    saving.mutate(change, { onSettled: onSettled });
  }

  if (saving.isPending) {
    return { open: open, state: { status: "pending" } };
  }
  if (saving.isError) {
    return { open: open, state: { status: "error", error: saving.error } };
  }
  if (saving.isSuccess) {
    return { open: open, state: { status: "success", url: saving.data } };
  }
  return { open: open, state: { status: "idle" } };
}
