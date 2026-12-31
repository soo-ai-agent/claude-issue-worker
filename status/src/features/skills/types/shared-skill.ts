import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";

export interface SharedSkill extends SharedSkillEntry {
  description: string;
  text: string;
}
