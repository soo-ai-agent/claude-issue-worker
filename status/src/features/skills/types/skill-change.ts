import type { SkillAction } from "@/features/skills/types/skill-action";

export interface SkillChange {
  readonly repo: string;
  readonly action: SkillAction;
  readonly group: string;
  readonly name: string;
  readonly files: readonly { readonly path: string; readonly text: string }[];
}
