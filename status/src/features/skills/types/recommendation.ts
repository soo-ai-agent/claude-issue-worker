import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { TermMatch } from "@/features/skills/types/term-match";

export interface Recommendation {
  readonly projectTerms: readonly TermMatch[];
  readonly skills: readonly RecommendedSkill[];
  readonly unclassified: readonly SkillNode[];
  readonly groups: readonly string[];
}
