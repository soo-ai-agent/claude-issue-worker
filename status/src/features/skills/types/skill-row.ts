import type { SkillSource } from "@/features/skills/types/skill-source";

export interface SkillRow {
  readonly name: string;
  readonly description: string;
  readonly source: SkillSource;
  readonly overridesShared: boolean;
}
