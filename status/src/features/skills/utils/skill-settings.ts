import type { SkillChange } from "@/features/skills/types/skill-change";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { makePurposeTemplate, makeSkillTemplate, splitNames } from "@/features/skills/utils/shared-skills";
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

export function makeCreateChange(repo: string, group: string, name: string, description: string): SkillChange {
  const folder: string = `skills/${group}/${name}`;
  return {
    repo: repo,
    action: SkillAction.CREATE,
    group: group,
    name: name,
    files: [
      { path: `${folder}/SKILL.md`, text: makeSkillTemplate(name, description) },
      { path: `${folder}/PURPOSE.md`, text: makePurposeTemplate(name) },
    ],
  };
}

export function makeUpdateChange(repo: string, skill: SharedSkill, text: string): SkillChange {
  return { repo: repo, action: SkillAction.UPDATE, group: skill.group, name: skill.name, files: [{ path: `${skill.path}/SKILL.md`, text: text }] };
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
