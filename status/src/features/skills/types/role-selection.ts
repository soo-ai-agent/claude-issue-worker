import type { SelectedSkill } from "@/features/skills/types/selected-skill";

export interface RoleSelection {
  readonly setting: string;
  readonly role: string;
  readonly selected: readonly SelectedSkill[];
}
