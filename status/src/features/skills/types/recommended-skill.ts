import type { SkillNode } from "@/features/skills/types/skill-node";

export interface RecommendedSkill {
  readonly skill: SkillNode;
  readonly matchedTermIds: readonly string[];
}
