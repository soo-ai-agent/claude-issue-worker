import type { ConnectedSkills } from "@/features/skills/types/connected-skills";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";

export type ConnectedSkillsView =
  | SkillsUnavailableView
  | { readonly status: "success"; readonly connected: ConnectedSkills };
