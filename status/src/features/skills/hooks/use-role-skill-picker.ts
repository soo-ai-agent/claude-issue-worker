import { useState } from "react";

import { filterSkills } from "@/features/skills/utils/shared-skills";
import type { SelectedSkill } from "@/features/skills/types/selected-skill";
import type { SkillRow } from "@/features/skills/types/skill-row";

export interface RoleSkillOption {
  readonly skill: SkillRow;
  readonly isSelected: boolean;
}

export interface RoleSkillPickerView {
  readonly filter: string;
  readonly changeFilter: (filter: string) => void;
  readonly options: readonly RoleSkillOption[];
}

export function useRoleSkillPicker(skills: readonly SkillRow[], selected: readonly SelectedSkill[]): RoleSkillPickerView {
  const [filter, setFilter] = useState<string>("");
  const selectedNames: ReadonlySet<string> = new Set(selected.map((skill: SelectedSkill): string => skill.name));
  return {
    filter: filter,
    changeFilter: setFilter,
    options: filterSkills(skills, filter).map((skill: SkillRow): RoleSkillOption => ({ skill: skill, isSelected: selectedNames.has(skill.name) })),
  };
}
