import type { SkillChange } from "@/features/skills/types/skill-change";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { namesOf } from "@/features/skills/utils/shared-skills";
import { SkillAction } from "@/features/skills/types/skill-action";

export function roleSkillSettings(edited: Readonly<Record<string, readonly string[]>>, saved: Readonly<Record<string, string>>): Record<string, string> {
  const sorted = (names: readonly string[]): string => names.toSorted().join(",");
  return Object.fromEntries(
    Object.entries(edited)
      .filter(([name, names]: [string, readonly string[]]): boolean => sorted(names) !== sorted(namesOf(saved[name])))
      .map(([name, names]: [string, readonly string[]]): [string, string] => [name, names.join(",")]),
  );
}

export function skillsConnectionSettings(repo: string, ref: string, groups: readonly string[]): Record<string, string> {
  const isOff: boolean = repo === "";
  return {
    CLAUDE_SKILLS_REPO: repo,
    CLAUDE_SKILLS_REF: isOff ? "" : ref,
    CLAUDE_SKILLS_GROUPS: isOff ? "" : groups.join(","),
  };
}

export function deleteSkillChange(repo: string, skill: SharedSkill): SkillChange {
  return { repo: repo, action: SkillAction.DELETE, group: skill.group, name: skill.name, files: [] };
}

export function skillsGroupsSettings(groups: readonly string[]): Record<string, string> {
  return { CLAUDE_SKILLS_GROUPS: groups.join(",") };
}

export function skillsRefSettings(ref: string): Record<string, string> {
  return { CLAUDE_SKILLS_REF: ref };
}
