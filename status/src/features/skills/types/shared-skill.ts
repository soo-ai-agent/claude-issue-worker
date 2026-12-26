import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";

export interface SharedSkill extends SharedSkillEntry {
  readonly description: string;
  // SKILL.md 본문. 용어집 분류(applies-to)에 쓴다. 읽지 못했으면 빈 글자
  readonly text: string;
}
