import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import type { Loaded } from "@/features/skills/types/loaded";

export interface SkillsSource {
  readonly repo: string;
  readonly pinnedRef: string;
  readonly groups: readonly string[];
  readonly readRef: string;
  readonly repository: Loaded<SkillsRepository | null>;
  readonly shared: Loaded<readonly SharedSkill[]>;
}
