import type { SkillNode } from "@/features/skills/types/skill-node";

export interface RecommendedSkill {
  readonly skill: SkillNode;
  // 이 스킬을 추천하게 만든 프로젝트 용어들
  readonly terms: readonly string[];
}
