import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import type { ConnectedSkillsView } from "@/features/skills/types/connected-skills-view";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import { findSkill } from "@/features/skills/utils/shared-skills";

export type SkillEditView =
  | SkillsUnavailableView
  | { readonly status: "missing" }
  | { readonly status: "readonly" }
  | { readonly status: "success"; readonly repo: string; readonly defaultBranch: string; readonly skill: SharedSkill };

export function useSkillEdit(group: string, name: string): SkillEditView {
  const skills: ConnectedSkillsView = useConnectedSkills();
  if (skills.status !== "success") {
    return skills;
  }
  const skill: SharedSkill | null = findSkill(skills.connected.skills, group, name) ?? null;
  if (skill === null) {
    return { status: "missing" };
  }
  if (!skills.connected.canWrite) {
    return { status: "readonly" };
  }
  return { status: "success", repo: skills.connected.repo, defaultBranch: skills.connected.defaultBranch, skill: skill };
}
