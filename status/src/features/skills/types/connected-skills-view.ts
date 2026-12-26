import type { ConnectedSkills } from "@/features/skills/types/connected-skills";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";

/** 공유 스킬 저장소를 읽은 상태입니다. success 일 때만 스킬 목록이 있어요. */
export type ConnectedSkillsView =
  | SkillsUnavailableView
  | { readonly status: "success"; readonly connected: ConnectedSkills };
