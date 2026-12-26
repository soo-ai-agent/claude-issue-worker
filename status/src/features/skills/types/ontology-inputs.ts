import type { ProjectSignals } from "@/features/skills/types/project-signals";

export interface OntologyInputs {
  readonly vocabularyText: string | null;
  readonly signals: ProjectSignals;
}
