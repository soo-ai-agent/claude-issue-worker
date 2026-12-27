// 설정 파일(.github/claude.yml)에 적을 값과 스킬을 지우는 PR 의 내용을 만든다
import { hasSameNames, splitNames } from "@/features/skills/utils/shared-skills";
import { type SharedSkill, SkillAction, type SkillChange } from "@/features/skills/types";

// 저장된 것과 달라진 역할만 골라 설정 값으로 만든다
export function makeChangedRoleSettings(
  edited: Record<string, string[]>,
  saved: Record<string, string>,
): Record<string, string> {
  const changed: Record<string, string> = {};
  for (const [setting, names] of Object.entries(edited)) {
    const savedNames = splitNames(saved[setting]);
    if (!hasSameNames(names, savedNames)) {
      changed[setting] = names.join(",");
    }
  }
  return changed;
}

// 저장소를 비우면 공유 스킬을 끄는 것이므로 버전과 그룹도 비운다
export function makeConnectionSettings(
  repo: string,
  ref: string,
  groups: string[],
): Record<string, string> {
  const isOff = repo === "";
  return {
    CLAUDE_SKILLS_REPO: repo,
    CLAUDE_SKILLS_REF: isOff ? "" : ref,
    CLAUDE_SKILLS_GROUPS: isOff ? "" : groups.join(","),
  };
}

export function makeDeleteChange(repo: string, skill: SharedSkill): SkillChange {
  return { repo, action: SkillAction.DELETE, group: skill.group, name: skill.name, files: [] };
}
