import type { SelectedSkill } from "@/features/skills/types/selected-skill";

export interface RoleSelection {
  setting: string;
  role: string;
  selected: SelectedSkill[];
}
