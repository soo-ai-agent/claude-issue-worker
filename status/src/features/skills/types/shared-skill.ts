import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";

export interface SharedSkill extends SharedSkillEntry {
  readonly description: string;
  readonly text: string;
}
