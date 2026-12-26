import type { ProjectSignals } from "@/features/skills/types/project-signals";

/** 분류 그래프와 추천을 만드는 재료입니다. 용어집이 없으면 vocabularyText 는 null 이에요. */
export interface OntologyInputs {
  readonly vocabularyText: string | null;
  readonly signals: ProjectSignals;
}
