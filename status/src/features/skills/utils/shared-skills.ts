// 이 이름들은 GitHub 주소와 엔진의 경로, 셸에 그대로 들어가므로 정해진 모양만 받는다
import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";
import type { SkillAction } from "@/features/skills/types/skill-action";
import type { SkillRow } from "@/features/skills/types/skill-row";
import { SkillSource } from "@/features/skills/types/skill-source";

// 예: soo-ai-agent/agent-skills, kim_acme/skills(기업 관리 계정)
const REPOSITORY_PATTERN: RegExp = /^[A-Za-z0-9](?:[A-Za-z0-9_-]*[A-Za-z0-9])?\/[A-Za-z0-9_.-]+$/;
// 예: main, release/2026, v1.2
const REF_PATTERN: RegExp = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const GROUP_PATTERN: RegExp = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const SKILL_NAME_PATTERN: RegExp = /^[a-z0-9][a-z0-9-]*$/;
// 예: skills/common/commit/SKILL.md
const SKILL_PATH_PATTERN: RegExp = /^skills\/([^/]+)\/([^/]+)\/SKILL\.md$/;
// 예: common, team.v2
const PATH_PART_PATTERN: RegExp = /^[A-Za-z0-9_.-]+$/;

export const SKILL_BRANCH_PREFIX: string = "skills/";

export function isRepositoryName(value: string): boolean {
  const isDotName: boolean = value.endsWith("/.") || value.endsWith("/..");
  return REPOSITORY_PATTERN.test(value) && !isDotName;
}

export function getRepositoryProblem(value: string): string | null {
  if (value === "" || isRepositoryName(value)) {
    return null;
  }
  return "소유자/저장소 모양으로 적어 주세요.";
}

export function isRefName(value: string): boolean {
  return REF_PATTERN.test(value) && !value.includes("..") && !value.endsWith("/");
}

export function getRefProblem(value: string): string | null {
  if (value === "" || isRefName(value)) {
    return null;
  }
  return "브랜치, 태그, 커밋 sha 를 영문, 숫자, . _ / - 로 적어 주세요.";
}

export function isGroupName(value: string): boolean {
  return GROUP_PATTERN.test(value);
}

export function isSkillName(value: string): boolean {
  return SKILL_NAME_PATTERN.test(value);
}

// 엔진(shared/skills.sh)의 그룹 이름 규칙과 같아야 한다
export function isSkillPathPart(value: string): boolean {
  return PATH_PART_PATTERN.test(value) && value !== "." && value !== "..";
}

// 엔진은 . 으로 시작하는 폴더의 스킬을 싣지 않는다
export function isLoadedSkillName(value: string): boolean {
  return isSkillPathPart(value) && !value.startsWith(".");
}

export function getNewNameProblem(name: string, names: readonly string[]): string | null {
  if (!isSkillName(name)) {
    return "이름은 영문 소문자, 숫자, - 로 짓고 영문 소문자나 숫자로 시작해 주세요.";
  }
  if (names.includes(name)) {
    return "이미 있는 이름이에요. 그룹이 달라도 이름은 겹치면 안 돼요.";
  }
  return null;
}

export function makeSkillBranchName(action: SkillAction, name: string, now: Date): string {
  const seconds: number = Math.floor(now.getTime() / 1000);
  return `${SKILL_BRANCH_PREFIX}${action}-${name}-${seconds}`;
}

export function splitNames(value: string | undefined): string[] {
  if (value === undefined) {
    return [];
  }
  const names: string[] = value.split(",").map((name: string): string => name.trim());
  return names.filter((name: string): boolean => name !== "");
}

export function hasSameNames(left: readonly string[], right: readonly string[]): boolean {
  return left.toSorted().join(",") === right.toSorted().join(",");
}

interface SkillSummary {
  name: string;
  description: string;
}

export function findSkillEntries(paths: readonly string[]): SharedSkillEntry[] {
  const entries: SharedSkillEntry[] = [];
  for (const path of paths) {
    const match: RegExpExecArray | null = SKILL_PATH_PATTERN.exec(path);
    if (match === null) {
      continue;
    }
    const [, group, name] = match;
    if (isSkillPathPart(group) && isLoadedSkillName(name)) {
      entries.push({ group, name, path: `skills/${group}/${name}` });
    }
  }
  return entries.sort(compareEntries);
}

function compareEntries(left: SharedSkillEntry, right: SharedSkillEntry): number {
  if (left.group !== right.group) {
    return left.group.localeCompare(right.group);
  }
  return left.name.localeCompare(right.name);
}

export function mergeSkills(local: readonly SkillSummary[], shared: readonly SkillSummary[]): SkillRow[] {
  const localNames: string[] = local.map((skill: SkillSummary): string => skill.name);
  const sharedNames: string[] = shared.map((skill: SkillSummary): string => skill.name);
  const localRows = local.map((skill: SkillSummary) => ({
    ...skill,
    source: SkillSource.LOCAL,
    isReplacingShared: sharedNames.includes(skill.name),
  }));
  const onlyShared: SkillSummary[] = shared.filter((skill: SkillSummary): boolean => !localNames.includes(skill.name));
  const sharedRows = onlyShared.map((skill: SkillSummary) => ({
    ...skill,
    source: SkillSource.SHARED,
    isReplacingShared: false,
  }));
  return [...localRows, ...sharedRows];
}

export function makeSkillTemplate(name: string, description: string): string {
  return `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\n---\n\n# ${name}\n\n이 스킬을 쓸 때 지킬 규칙을 적어 주세요.\n`;
}

export function makePurposeTemplate(name: string): string {
  return `# ${name} 의 근거\n\n- 출처: \n- 맡는 일: \n- 맡지 않는 일: \n- 모델 한정 주의: 없음\n`;
}

export function filterSkills<T extends { name: string; description: string; group?: string }>(skills: readonly T[], keyword: string): T[] {
  const word: string = keyword.trim().toLowerCase();
  return skills.filter((skill: T): boolean => {
    const searchText: string = `${skill.group ?? ""} ${skill.name} ${skill.description}`.toLowerCase();
    return searchText.includes(word);
  });
}

export interface SkillGroup<T> {
  group: string;
  skills: T[];
}

export function groupSkills<T extends { group: string }>(skills: readonly T[]): SkillGroup<T>[] {
  const groupNames: string[] = [...new Set(skills.map((skill: T): string => skill.group))];
  return groupNames.map((group: string) => ({
    group,
    skills: skills.filter((skill: T): boolean => skill.group === group),
  }));
}

export function findSkill<T extends { group: string; name: string }>(skills: readonly T[], group: string | undefined, name: string | undefined): T | undefined {
  if (group === undefined || name === undefined) {
    return undefined;
  }
  if (!isSkillPathPart(group) || !isLoadedSkillName(name)) {
    return undefined;
  }
  return skills.find((skill: T): boolean => skill.group === group && skill.name === name);
}

export function pickSkillsInGroups<T extends { group: string }>(skills: T[], groups: string[]): T[] {
  if (groups.length === 0) {
    return skills;
  }
  return skills.filter((skill: T): boolean => groups.includes(skill.group));
}
