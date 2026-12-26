import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { TermMatch } from "@/features/skills/types/term-match";

export interface Recommendation {
  readonly projectTerms: readonly TermMatch[];
  readonly skills: readonly RecommendedSkill[];
  // 용어가 없어 판단 못 한 스킬. Claude 가 설명으로 고르거나 사람이 고른다
  readonly unclassified: readonly SkillNode[];
  // 엔진이 실을 그룹(CLAUDE_SKILLS_GROUPS). 추천 스킬이 든 그룹, 이름순
  readonly groups: readonly string[];
}
