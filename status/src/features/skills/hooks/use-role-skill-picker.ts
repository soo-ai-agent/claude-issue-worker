import { useState } from "react";

import { filterSkills } from "@/features/skills/utils/shared-skills";
import type { SelectedSkill, SkillRow } from "@/features/skills/types";

export interface RoleSkillOption {
  skill: SkillRow;
  isSelected: boolean;
}

export interface RoleSkillPickerView {
  filter: string;
  changeFilter: (filter: string) => void;
  options: RoleSkillOption[];
}

export function useRoleSkillPicker(
  skills: SkillRow[],
  selected: SelectedSkill[],
): RoleSkillPickerView {
  const [filter, setFilter] = useState("");
  const selectedNames = new Set(selected.map((skill) => skill.name));
  return {
    filter,
    changeFilter: setFilter,
    options: filterSkills(skills, filter).map((skill): RoleSkillOption => ({
      skill,
      isSelected: selectedNames.has(skill.name),
    })),
  };
}
