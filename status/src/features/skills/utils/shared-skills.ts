// 이 이름들은 GitHub 주소와 엔진의 경로, 셸에 그대로 들어가므로 정해진 모양만 받는다
import { getSkillDescription } from "@/lib/github/setup";
import { SkillAction } from "@/features/skills/types/skill-action";
import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";
import type { SkillRow } from "@/features/skills/types/skill-row";
import { SkillSource } from "@/features/skills/types/skill-source";
import type { RoleSelection } from "@/features/skills/types/role-selection";
import type { SelectedSkill } from "@/features/skills/types/selected-skill";

const REPOSITORY_PATTERN: RegExp = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\/[A-Za-z0-9_.-]+$/;
const REF_PATTERN: RegExp = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const GROUP_PATTERN: RegExp = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const SKILL_NAME_PATTERN: RegExp = /^[a-z0-9][a-z0-9-]*$/;
const SKILL_PATH_PATTERN: RegExp = /^skills\/([^/]+)\/([^/]+)\/SKILL\.md$/;

export function isRepositoryName(value: string): boolean {
  return REPOSITORY_PATTERN.test(value) && !/\/\.\.?$/.test(value);
}

export function checkSkillsRepository(value: string): string | null {
  return value === "" || isRepositoryName(value) ? null : "소유자/저장소 모양으로 적어 주세요.";
}

export function checkSkillsRef(value: string): string | null {
  const isUsable: boolean = value === "" || (REF_PATTERN.test(value) && !value.includes("..") && !value.endsWith("/"));
  return isUsable ? null : "브랜치, 태그, 커밋 sha 를 영문, 숫자, . _ / - 로 적어 주세요.";
}

export function isGroupName(value: string): boolean {
  return GROUP_PATTERN.test(value);
}

export function isSkillName(value: string): boolean {
  return SKILL_NAME_PATTERN.test(value);
}

// 엔진(shared/lib.sh)의 그룹 이름 규칙과 같아야 한다
export function isSkillPathPart(value: string): boolean {
  return /^[A-Za-z0-9_.-]+$/.test(value) && value !== "." && value !== "..";
}

// 엔진은 . 으로 시작하는 폴더의 스킬을 싣지 않는다
export function isLoadedSkillName(value: string): boolean {
  return isSkillPathPart(value) && !value.startsWith(".");
}

export function checkNewSkillName(name: string, names: readonly string[]): string | null {
  if (!isSkillName(name)) {
    return "이름은 영문 소문자, 숫자, - 로 짓고 영문 소문자나 숫자로 시작해 주세요.";
  }
  return names.includes(name) ? "이미 있는 이름이에요. 그룹이 달라도 이름은 겹치면 안 돼요." : null;
}

export function makeSkillBranchName(action: SkillAction, name: string, now: Date): string {
  return `skills/${action}-${name}-${Math.floor(now.getTime() / 1000)}`;
}

export function splitNames(value: string | undefined): string[] {
  return (value ?? "").split(",").map((name: string): string => name.trim()).filter(Boolean);
}

interface SkillSummary {
  readonly name: string;
  readonly description: string;
}

export function readNameAndDescription(text: string): SkillSummary {
  const head: string = text.startsWith("---") ? text.split("\n---")[0] : "";
  const name: string = /^name:[ \t]*(.*)$/m.exec(head)?.[1].trim().replace(/^["']|["']$/g, "") ?? "";
  return { name: name, description: getSkillDescription(text) };
}

export function findSkillEntries(paths: readonly string[]): SharedSkillEntry[] {
  return paths.flatMap((path: string): SharedSkillEntry[] => {
    const match: RegExpExecArray | null = SKILL_PATH_PATTERN.exec(path);
    if (match === null) {
      return [];
    }
    const [, group, name] = match;
    return isSkillPathPart(group) && isLoadedSkillName(name) ? [{ group: group, name: name, path: `skills/${group}/${name}` }] : [];
  }).sort((left: SharedSkillEntry, right: SharedSkillEntry): number => left.group.localeCompare(right.group) || left.name.localeCompare(right.name));
}

export function mergeSkills(local: readonly SkillSummary[], shared: readonly SkillSummary[]): SkillRow[] {
  const sharedNames: Set<string> = new Set(shared.map((skill: SkillSummary): string => skill.name));
  const localNames: Set<string> = new Set(local.map((skill: SkillSummary): string => skill.name));
  const localRows: SkillRow[] = local.map((skill: SkillSummary): SkillRow => (
    { ...skill, source: SkillSource.LOCAL, overridesShared: sharedNames.has(skill.name) }
  ));
  const sharedRows: SkillRow[] = shared
    .filter((skill: SkillSummary): boolean => !localNames.has(skill.name))
    .map((skill: SkillSummary): SkillRow => ({ ...skill, source: SkillSource.SHARED, overridesShared: false }));
  return [...localRows, ...sharedRows];
}

export function makeSkillTemplate(name: string, description: string): string {
  return `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\n---\n\n# ${name}\n\n이 스킬을 쓸 때 지킬 규칙을 적어 주세요.\n`;
}

export function makePurposeTemplate(name: string): string {
  return `# ${name} 의 근거\n\n- 출처: \n- 맡는 일: \n- 맡지 않는 일: \n- 모델 한정 주의: 없음\n`;
}

export const ROLE_SKILL_SETTINGS: readonly (readonly [string, string])[] = [
  ["CLAUDE_WORK_SKILLS", "일꾼"],
  ["CLAUDE_TEST_SKILLS", "테스터"],
  ["CLAUDE_REVIEW_SKILLS", "리뷰어"],
];

export function findRolesUsingSkill(values: Readonly<Record<string, string>>, name: string): string[] {
  return ROLE_SKILL_SETTINGS
    .filter(([setting]: readonly [string, string]): boolean => splitNames(values[setting]).includes(name))
    .map(([, role]: readonly [string, string]): string => role);
}

export interface SkillGroup<T> {
  readonly group: string;
  readonly skills: readonly T[];
}

export function filterSkills<T extends { readonly name: string; readonly description: string; readonly group?: string }>(skills: readonly T[], keyword: string): T[] {
  const word: string = keyword.trim().toLowerCase();
  return skills.filter((skill: T): boolean => {
    const searchText: string = `${skill.group ?? ""} ${skill.name} ${skill.description}`.toLowerCase();
    return searchText.includes(word);
  });
}

export function groupSkills<T extends { readonly group: string }>(skills: readonly T[]): SkillGroup<T>[] {
  const groups: Map<string, T[]> = new Map();
  for (const skill of skills) {
    groups.set(skill.group, [...groups.get(skill.group) ?? [], skill]);
  }
  return [...groups].map(([group, found]: [string, T[]]): SkillGroup<T> => ({ group: group, skills: found }));
}

export function findSkill<T extends { readonly group: string; readonly name: string }>(skills: readonly T[], group: string | undefined, name: string | undefined): T | undefined {
  if (group === undefined || name === undefined || !isSkillPathPart(group) || !isLoadedSkillName(name)) {
    return undefined;
  }
  return skills.find((skill: T): boolean => skill.group === group && skill.name === name);
}

export function pickSkillsInGroups<T extends { readonly group: string }>(skills: readonly T[], groups: readonly string[]): T[] {
  return skills.filter((skill: T): boolean => groups.length === 0 || groups.includes(skill.group));
}

export function makeRoleSelections(edited: Readonly<Record<string, readonly string[]>>, saved: Readonly<Record<string, string>>, skills: readonly SkillRow[]): RoleSelection[] {
  return ROLE_SKILL_SETTINGS.map(([setting, role]: readonly [string, string]): RoleSelection => ({
    setting: setting,
    role: role,
    selected: (edited[setting] ?? splitNames(saved[setting])).map((name: string): SelectedSkill => ({
      name: name,
      row: skills.find((skill: SkillRow): boolean => skill.name === name) ?? null,
    })),
  }));
}

export function getSkillSourceLabel(row: SkillRow | null): string {
  if (row === null) {
    return "찾지 못함";
  }
  if (row.source === SkillSource.SHARED) {
    return "공유";
  }
  return row.overridesShared ? "로컬 · 공유 대신" : "로컬";
}
