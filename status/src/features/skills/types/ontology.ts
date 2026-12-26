import type { Recommendation } from "@/features/skills/types/recommendation";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Vocabulary } from "@/features/skills/types/vocabulary";

export interface Ontology {
  readonly vocabulary: Vocabulary | null;
  readonly skills: readonly SkillNode[];
  readonly problems: readonly string[];
  readonly recommendation: Recommendation;
}
