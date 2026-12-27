import type { Recommendation } from "@/features/skills/types/recommendation";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Vocabulary } from "@/features/skills/types/vocabulary";

export interface Ontology {
  vocabulary: Vocabulary | null;
  skills: SkillNode[];
  problems: string[];
  recommendation: Recommendation;
}
