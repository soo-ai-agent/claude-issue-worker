import { useMutation, useQueryClient } from "@tanstack/react-query";

import { saveSkillChange } from "@/features/skills/api/save-skill-change";
import { skillPullsOptions } from "@/features/skills/api/shared-skills";
import type { SkillChange } from "@/features/skills/types";

// 스킬을 바꾸는 PR 을 열고 열린 PR 목록을 다시 읽는다. data 는 연 PR 의 주소다
export function useChangeSharedSkill() {
  const queryClient = useQueryClient();

  function reloadPulls(_url: string | undefined, _error: Error | null, change: SkillChange) {
    return queryClient.invalidateQueries({ queryKey: skillPullsOptions(change.repo).queryKey });
  }

  return useMutation({ mutationFn: saveSkillChange, onSettled: reloadPulls });
}
