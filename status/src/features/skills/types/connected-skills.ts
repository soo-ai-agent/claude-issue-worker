import type { SharedSkill } from "@/features/skills/types/shared-skill";

export interface ConnectedSkills {
  readonly values: Readonly<Record<string, string>>;
  readonly repo: string;
  readonly readRef: string;
  readonly defaultBranch: string;
  readonly canWrite: boolean;
  readonly skills: readonly SharedSkill[];
}
