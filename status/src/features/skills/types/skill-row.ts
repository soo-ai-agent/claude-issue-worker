import type { SkillSource } from "@/features/skills/types/skill-source";

export interface SkillRow {
  name: string;
  description: string;
  source: SkillSource;
  isReplacingShared: boolean;
}
