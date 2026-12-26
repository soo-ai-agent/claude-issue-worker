import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { type ChangeSharedSkill, useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";
import { findRolesUsingSkill } from "@/features/skills/utils/shared-skills";
import { makeDeleteChange } from "@/features/skills/utils/skill-settings";

export interface SharedSkillDeleteButtonView {
  readonly state: SkillPullState;
  readonly roles: readonly string[];
  readonly remove: (onSettled: () => void) => void;
}

export function useSharedSkillDeleteButton(repo: string, skill: SharedSkill, values: Readonly<Record<string, string>>): SharedSkillDeleteButtonView {
  const changing: ChangeSharedSkill = useChangeSharedSkill();

  function remove(onSettled: () => void): void {
    changing.openPull(makeDeleteChange(repo, skill), onSettled);
  }

  return { state: changing.state, roles: findRolesUsingSkill(values, skill.name), remove: remove };
}
