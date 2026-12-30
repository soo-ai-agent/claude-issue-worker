import { hasSameNames, splitNames } from "@/features/skills/utils/shared-skills";
import { type SharedSkill, SkillAction, type SkillChange } from "@/features/skills/types";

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
