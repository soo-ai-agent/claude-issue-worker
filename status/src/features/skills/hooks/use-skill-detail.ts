import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import type { ConnectedSkills } from "@/features/skills/types/connected-skills";
import type { ConnectedSkillsView } from "@/features/skills/types/connected-skills-view";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import { findSkill } from "@/features/skills/utils/shared-skills";

export type SkillDetailView =
  | SkillsUnavailableView
  | { readonly status: "missing" }
  | { readonly status: "success"; readonly connected: ConnectedSkills; readonly skill: SharedSkill };

export function useSkillDetail(group: string, name: string): SkillDetailView {
  const skills: ConnectedSkillsView = useConnectedSkills();
  if (skills.status !== "success") {
    return skills;
  }
  const skill: SharedSkill | null = findSkill(skills.connected.skills, group, name) ?? null;
  if (skill === null) {
    return { status: "missing" };
  }
  return { status: "success", connected: skills.connected, skill: skill };
}
