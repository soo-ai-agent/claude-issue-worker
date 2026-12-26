import type { Recommendation } from "@/features/skills/types/recommendation";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Vocabulary } from "@/features/skills/types/vocabulary";

export interface Ontology {
  // 스킬 저장소에 vocabulary.yml 이 없으면 null
  readonly vocabulary: Vocabulary | null;
  readonly skills: readonly SkillNode[];
  // 용어집과 스킬이 어긋난 곳(없는 용어, 다른 이름 사용, 순환 is-a). 스킬 저장소의 검사와 같은 규칙
  readonly problems: readonly string[];
  readonly recommendation: Recommendation;
}
