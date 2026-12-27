import { useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { findRolesUsingSkill } from "@/features/skills/utils/shared-skills";
import { makeDeleteChange } from "@/features/skills/utils/skill-settings";
import type { SharedSkill, SkillPullState } from "@/features/skills/types";

export interface SharedSkillDeleteButtonView {
  state: SkillPullState;
  roles: string[];
  remove: (onSettled: () => void) => void;
}

export function useSharedSkillDeleteButton(
  repo: string,
  skill: SharedSkill,
  values: Record<string, string>,
): SharedSkillDeleteButtonView {
  const changing = useChangeSharedSkill();

  function remove(onSettled: () => void) {
    changing.openPull(makeDeleteChange(repo, skill), onSettled);
  }

  return { state: changing.state, roles: findRolesUsingSkill(values, skill.name), remove };
}
