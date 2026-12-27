import type { SkillAction } from "@/features/skills/types/skill-action";

export interface SkillChange {
  repo: string;
  action: SkillAction;
  group: string;
  name: string;
  files: { path: string; text: string }[];
}
