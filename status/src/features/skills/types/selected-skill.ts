import type { SkillRow } from "@/features/skills/types/skill-row";

export interface SelectedSkill {
  readonly name: string;
  readonly row: SkillRow | null;
}
