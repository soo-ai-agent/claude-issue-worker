import type { SkillAction } from "@/features/skills/types/skill-action";
import type { SkillChangeFile } from "@/features/skills/types/skill-change-file";

export interface SkillChange {
  repo: string;
  action: SkillAction;
  group: string;
  name: string;
  files: SkillChangeFile[];
}
