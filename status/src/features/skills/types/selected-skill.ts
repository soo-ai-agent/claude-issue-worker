import type { SkillRow } from "@/features/skills/types/skill-row";

export interface SelectedSkill {
  name: string;
  row: SkillRow | null;
}
