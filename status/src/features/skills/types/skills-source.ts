import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import type { Loaded } from "@/features/skills/types/loaded";

export interface SkillsSource {
  repo: string;
  pinnedRef: string;
  groups: string[];
  readRef: string;
  repository: Loaded<SkillsRepository | null>;
  shared: Loaded<SharedSkill[]>;
}
