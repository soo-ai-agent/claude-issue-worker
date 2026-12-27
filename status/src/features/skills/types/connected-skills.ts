import type { SharedSkill } from "@/features/skills/types/shared-skill";

export interface ConnectedSkills {
  values: Record<string, string>;
  repo: string;
  readRef: string;
  defaultBranch: string;
  canWrite: boolean;
  skills: SharedSkill[];
}
