// 공유 스킬 저장소(skills/<그룹>/<이름>/SKILL.md)를 다루는 판단과 변환입니다.
// 저장소 이름, 버전, 그룹, 스킬 이름은 GitHub 주소와 엔진의 경로, 셸로 흘러가므로 여기 모양만 받습니다.
import { descriptionOf } from "@/lib/github/setup";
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

/** 저장소 이름이 owner/name 모양이면 true 입니다. */
export function isRepositoryName(value: string): boolean {
  return REPOSITORY_PATTERN.test(value) && !/\/\.\.?$/.test(value);
}

/**
 * 스킬 저장소 칸을 검사합니다. 빈 값은 「끔」이라 받습니다.
 *
 * @returns 잘못됐으면 고칠 말, 맞으면 null.
 */
export function checkSkillsRepository(value: string): string | null {
  return value === "" || isRepositoryName(value) ? null : "소유자/저장소 모양으로 적어 주세요.";
}

/**
 * 버전(브랜치, 태그, 커밋) 칸을 검사합니다. 빈 값은 기본 브랜치라 받습니다.
 *
 * @returns 잘못됐으면 고칠 말, 맞으면 null.
 */
export function checkSkillsRef(value: string): string | null {
  return value === "" || (REF_PATTERN.test(value) && !value.includes("..") && !value.endsWith("/"))
    ? null
    : "브랜치, 태그, 커밋 sha 를 영문, 숫자, . _ / - 로 적어 주세요.";
}

export function isGroupName(value: string): boolean {
  return GROUP_PATTERN.test(value);
}

export function isSkillName(value: string): boolean {
  return SKILL_NAME_PATTERN.test(value);
}

/** 엔진이 받는 그룹 이름이면 true 입니다(shared/lib.sh 와 같은 규칙). 새 그룹 검사(isGroupName)보다 넓습니다. */
export function isSkillPathPart(value: string): boolean {
  return /^[A-Za-z0-9_.-]+$/.test(value) && value !== "." && value !== "..";
}

/** 엔진이 이어 싣는 스킬 폴더 이름이면 true 입니다. 엔진은 셸 glob 으로 skills/<그룹> 아래 폴더를 찾아 . 으로 시작하는 폴더는 싣지 않습니다. */
export function isLoadedSkillName(value: string): boolean {
  return isSkillPathPart(value) && !value.startsWith(".");
}

/**
 * 새 스킬 이름을 검사합니다. 엔진이 여러 그룹을 한 폴더에 이으므로 그룹이 달라도 겹치면 안 됩니다.
 *
 * @param name - 새 이름.
 * @param names - 이미 있는 모든 그룹의 스킬 이름.
 * @returns 잘못됐으면 고칠 말, 맞으면 null.
 */
export function checkNewSkillName(name: string, names: readonly string[]): string | null {
  if (!isSkillName(name)) {
    return "이름은 영문 소문자, 숫자, - 로 짓고 영문 소문자나 숫자로 시작해 주세요.";
  }
  return names.includes(name) ? "이미 있는 이름이에요. 그룹이 달라도 이름은 겹치면 안 돼요." : null;
}

/**
 * 스킬을 바꾸는 PR 의 브랜치 이름입니다.
 *
 * @param action - 만들기, 고치기, 지우기.
 * @param name - 스킬 이름.
 * @param now - 지금 시각. 이름이 겹치지 않게 초를 붙입니다.
 */
export function skillBranchName(action: SkillAction, name: string, now: Date): string {
  return `skills/${action}-${name}-${Math.floor(now.getTime() / 1000)}`;
}

/** 쉼표로 나눈 이름 목록입니다. 빈 칸은 뺍니다. */
export function namesOf(value: string | undefined): string[] {
  return (value ?? "").split(",").map((name: string): string => name.trim()).filter(Boolean);
}

/** SKILL.md 머리말의 name 과 description 입니다. name 이 없으면 빈 글자입니다. */
export function frontmatterOf(text: string): { name: string; description: string } {
  const head: string = text.startsWith("---") ? text.split("\n---")[0] : "";
  const name: string = /^name:[ \t]*(.*)$/m.exec(head)?.[1].trim().replace(/^["']|["']$/g, "") ?? "";
  return { name: name, description: descriptionOf(text) };
}

/**
 * 저장소 파일 목록에서 스킬을 골라 냅니다. 엔진이 싣지 않는 모양의 그룹과 이름만 뺍니다.
 *
 * @param paths - 저장소 맨 위에서 본 파일 경로.
 * @returns 그룹, 이름 순으로 늘어놓은 스킬.
 */
export function skillEntriesOf(paths: readonly string[]): SharedSkillEntry[] {
  return paths.flatMap((path: string): SharedSkillEntry[] => {
    const match: RegExpExecArray | null = SKILL_PATH_PATTERN.exec(path);
    if (match === null || !isSkillPathPart(match[1]) || !isLoadedSkillName(match[2])) {
      return [];
    }
    return [{ group: match[1], name: match[2], path: `skills/${match[1]}/${match[2]}` }];
  }).sort((a: SharedSkillEntry, b: SharedSkillEntry): number => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
}

/**
 * 로컬 스킬과 공유 스킬을 한 목록으로 합칩니다. 이름이 같으면 엔진처럼 로컬이 이깁니다.
 *
 * @param local - 작업 저장소 .claude/skills 의 스킬.
 * @param shared - 고른 그룹의 공유 스킬.
 */
export function mergeSkills(local: readonly { name: string; description: string }[], shared: readonly { name: string; description: string }[]): SkillRow[] {
  const sharedNames: Set<string> = new Set(shared.map((skill: { name: string }): string => skill.name));
  const localNames: Set<string> = new Set(local.map((skill: { name: string }): string => skill.name));
  return [
    ...local.map((skill: { name: string; description: string }): SkillRow => ({
      ...skill, source: SkillSource.LOCAL, overridesShared: sharedNames.has(skill.name),
    })),
    ...shared.filter((skill: { name: string }): boolean => !localNames.has(skill.name))
      .map((skill: { name: string; description: string }): SkillRow => ({
        ...skill, source: SkillSource.SHARED, overridesShared: false,
      })),
  ];
}

/** 새 스킬의 SKILL.md 입니다. 설명은 따옴표로 감싸 YAML 로 읽히게 씁니다. */
export function skillTemplate(name: string, description: string): string {
  return `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\n---\n\n# ${name}\n\n이 스킬을 쓸 때 지킬 규칙을 적어 주세요.\n`;
}

/** 새 스킬의 PURPOSE.md 입니다. */
export function purposeTemplate(name: string): string {
  return `# ${name} 의 근거\n\n- 출처: \n- 맡는 일: \n- 맡지 않는 일: \n- 모델 한정 주의: 없음\n`;
}

/** 역할마다 늘 싣는 스킬을 적는 설정 [이름, 역할] 입니다. */
export const ROLE_SKILL_SETTINGS: readonly (readonly [string, string])[] = [
  ["CLAUDE_WORK_SKILLS", "일꾼"],
  ["CLAUDE_TEST_SKILLS", "테스터"],
  ["CLAUDE_REVIEW_SKILLS", "리뷰어"],
];

/** 이 스킬을 늘 싣는 역할입니다. 지우기 전에 알려 줍니다. */
export function rolesUsing(values: Readonly<Record<string, string>>, name: string): string[] {
  return ROLE_SKILL_SETTINGS
    .filter(([setting]: readonly [string, string]): boolean => namesOf(values[setting]).includes(name))
    .map(([, role]: readonly [string, string]): string => role);
}

/** 그룹 하나와 그 그룹의 스킬입니다. */
export interface SkillGroup<T> {
  readonly group: string;
  readonly skills: readonly T[];
}

/**
 * 이름, 그룹, 설명에 찾는 말이 든 스킬만 남깁니다. 대소문자는 가리지 않고, 빈 말이면 모두 남깁니다.
 *
 * @param skills - 찾을 스킬.
 * @param keyword - 사람이 적은 찾는 말.
 */
export function filterSkills<T extends { readonly name: string; readonly description: string; readonly group?: string }>(skills: readonly T[], keyword: string): T[] {
  const word: string = keyword.trim().toLowerCase();
  return skills.filter((skill: T): boolean => word === "" || `${skill.group ?? ""} ${skill.name} ${skill.description}`.toLowerCase().includes(word));
}

/**
 * 스킬을 처음 나온 그룹 순서대로 묶습니다.
 *
 * @param skills - 그룹, 이름 순으로 늘어놓은 스킬.
 */
export function groupSkills<T extends { readonly group: string }>(skills: readonly T[]): SkillGroup<T>[] {
  const groups: Map<string, T[]> = new Map();
  for (const skill of skills) {
    groups.set(skill.group, [...groups.get(skill.group) ?? [], skill]);
  }
  return [...groups].map(([group, found]: [string, T[]]): SkillGroup<T> => ({ group: group, skills: found }));
}

/**
 * 주소의 그룹과 이름으로 스킬을 찾습니다. 모양이 맞지 않으면 API 주소에 넣지 않도록 찾지 않습니다.
 *
 * @returns 찾은 스킬. 모양이 틀리거나 없으면 undefined.
 */
export function findSkill<T extends { readonly group: string; readonly name: string }>(skills: readonly T[], group: string | undefined, name: string | undefined): T | undefined {
  if (group === undefined || name === undefined || !isSkillPathPart(group) || !isLoadedSkillName(name)) {
    return undefined;
  }
  return skills.find((skill: T): boolean => skill.group === group && skill.name === name);
}

/** 고른 그룹의 스킬만 남깁니다. 그룹을 고르지 않았으면 모두 남깁니다. */
export function skillsInGroups<T extends { readonly group: string }>(skills: readonly T[], groups: readonly string[]): T[] {
  return skills.filter((skill: T): boolean => groups.length === 0 || groups.includes(skill.group));
}

/** 역할마다 고른 스킬을 모읍니다. 아직 저장하지 않은 고친 값(edited)이 저장된 값(saved)보다 먼저예요. */
export function roleSelectionsOf(edited: Readonly<Record<string, readonly string[]>>, saved: Readonly<Record<string, string>>, skills: readonly SkillRow[]): RoleSelection[] {
  return ROLE_SKILL_SETTINGS.map(([setting, role]: readonly [string, string]): RoleSelection => ({
    setting: setting,
    role: role,
    selected: (edited[setting] ?? namesOf(saved[setting])).map((name: string): SelectedSkill => ({
      name: name,
      row: skills.find((skill: SkillRow): boolean => skill.name === name) ?? null,
    })),
  }));
}

/** 스킬이 어디서 왔는지 이름 옆에 붙이는 짧은 글입니다. */
export function skillMark(row: SkillRow | null): string {
  if (row === null) {
    return "찾지 못함";
  }
  if (row.source === SkillSource.SHARED) {
    return "공유";
  }
  return row.overridesShared ? "로컬 · 공유 대신" : "로컬";
}
