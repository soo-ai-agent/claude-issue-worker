import type { Loaded } from "@/features/skills/types/loaded";
import type { SkillsSource } from "@/features/skills/types/skills-source";

export interface SkillsConnection {
  readonly settings: Loaded<Readonly<Record<string, string>>>;
  readonly source: SkillsSource;
}
