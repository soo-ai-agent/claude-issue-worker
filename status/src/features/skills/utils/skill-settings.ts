import { hasSameNames, splitNames } from "@/features/skills/utils/shared-skills";
import {
  type SelectedSkill,
  type SharedSkill,
  SkillAction,
  type SkillChange,
  type SkillRow,
} from "@/features/skills/types";

const ROLE_SKILL_SETTINGS: [string, string][] = [
  ["CLAUDE_WORK_SKILLS", "일꾼"],
  ["CLAUDE_TEST_SKILLS", "테스터"],
  ["CLAUDE_REVIEW_SKILLS", "리뷰어"],
];

export function findRolesUsingSkill(values: Record<string, string>, name: string): string[] {
  const usingRoles = ROLE_SKILL_SETTINGS.filter(([setting]) => {
    return splitNames(values[setting]).includes(name);
  });
  return usingRoles.map(([, role]) => role);
}

interface RoleSelection {
  setting: string;
  role: string;
  selected: SelectedSkill[];
}

export function makeRoleSelections(
  edited: Record<string, string[]>,
  saved: Record<string, string>,
  skills: SkillRow[],
): RoleSelection[] {
  return ROLE_SKILL_SETTINGS.map(([setting, role]) => {
    const names = edited[setting] ?? splitNames(saved[setting]);
    const selected = names.map((name) => ({
      name,
      row: skills.find((skill) => skill.name === name) ?? null,
    }));
    return { setting, role, selected };
  });
}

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

export function removeSavedEdits(
  latest: Record<string, string[]>,
  sent: Record<string, string[]>,
): Record<string, string[]> {
  const unsaved = Object.entries(latest).filter(([setting, names]) => names !== sent[setting]);
  return Object.fromEntries(unsaved);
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
