import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import type { ConnectedSkills } from "@/features/skills/types/connected-skills";
import type { ConnectedSkillsView } from "@/features/skills/types/connected-skills-view";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import { findSkill } from "@/features/skills/utils/shared-skills";

export type SkillDetailView =
  | SkillsUnavailableView
  // 읽는 버전에 그 스킬이 없다
  | { readonly status: "missing" }
  | { readonly status: "success"; readonly connected: ConnectedSkills; readonly skill: SharedSkill };

/** 주소의 그룹과 이름으로 공유 스킬 하나를 찾습니다. */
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
