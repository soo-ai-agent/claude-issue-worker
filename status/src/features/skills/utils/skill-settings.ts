import type { SkillChange } from "@/features/skills/types/skill-change";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { splitNames } from "@/features/skills/utils/shared-skills";
import { SkillAction } from "@/features/skills/types/skill-action";

export function makeChangedRoleSettings(edited: Readonly<Record<string, readonly string[]>>, saved: Readonly<Record<string, string>>): Record<string, string> {
  const joinSorted = (names: readonly string[]): string => names.toSorted().join(",");
  return Object.fromEntries(
    Object.entries(edited)
      .filter(([name, names]: [string, readonly string[]]): boolean => joinSorted(names) !== joinSorted(splitNames(saved[name])))
      .map(([name, names]: [string, readonly string[]]): [string, string] => [name, names.join(",")]),
  );
}

export function makeConnectionSettings(repo: string, ref: string, groups: readonly string[]): Record<string, string> {
  const isOff: boolean = repo === "";
  return {
    CLAUDE_SKILLS_REPO: repo,
    CLAUDE_SKILLS_REF: isOff ? "" : ref,
    CLAUDE_SKILLS_GROUPS: isOff ? "" : groups.join(","),
  };
}

export function makeDeleteChange(repo: string, skill: SharedSkill): SkillChange {
  return { repo: repo, action: SkillAction.DELETE, group: skill.group, name: skill.name, files: [] };
}

export function makeGroupsSettings(groups: readonly string[]): Record<string, string> {
  return { CLAUDE_SKILLS_GROUPS: groups.join(",") };
}

export function makeRefSettings(ref: string): Record<string, string> {
  return { CLAUDE_SKILLS_REF: ref };
}
