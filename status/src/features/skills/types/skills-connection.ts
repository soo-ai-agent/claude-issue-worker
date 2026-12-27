import type { Loaded } from "@/features/skills/types/loaded";
import type { SkillsSource } from "@/features/skills/types/skills-source";

export interface SkillsConnection {
  settings: Loaded<Record<string, string>>;
  source: SkillsSource;
}
