import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { type ChangeSharedSkill, useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";
import { rolesUsing } from "@/features/skills/utils/shared-skills";
import { deleteSkillChange } from "@/features/skills/utils/skill-settings";

export interface SharedSkillDeleteButtonView {
  readonly state: SkillPullState;
  // 이 스킬을 늘 싣는 역할. 지우기 전에 알려 준다
  readonly roles: readonly string[];
  // 지우는 PR 을 올린다. onSettled 는 성공하든 실패하든 끝나면 부른다
  readonly remove: (onSettled: () => void) => void;
}

/** 스킬 폴더를 지우는 PR 을 올리는 버튼이 쓸 값입니다. */
export function useSharedSkillDeleteButton(repo: string, skill: SharedSkill, values: Readonly<Record<string, string>>): SharedSkillDeleteButtonView {
  const changing: ChangeSharedSkill = useChangeSharedSkill();

  function remove(onSettled: () => void): void {
    changing.open(deleteSkillChange(repo, skill), onSettled);
  }

  return { state: changing.state, roles: rolesUsing(values, skill.name), remove: remove };
}
