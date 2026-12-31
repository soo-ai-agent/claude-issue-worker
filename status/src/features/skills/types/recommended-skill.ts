import type { SkillNode } from "@/features/skills/types/skill-node";

export interface RecommendedSkill {
  skill: SkillNode;
  matchedTermIds: string[];
}
