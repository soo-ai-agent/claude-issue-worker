// 이 이름들은 GitHub 주소와 엔진의 경로, 셸에 그대로 들어가므로 정해진 모양만 받는다
import { SkillSource } from "@/features/skills/types";
import type { SharedSkillEntry, SkillAction, SkillRow } from "@/features/skills/types";

// 예: soo-ai-agent/agent-skills, kim_acme/skills(기업 관리 계정)
const REPOSITORY_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9_-]*[A-Za-z0-9])?\/[A-Za-z0-9_.-]+$/;
// 예: main, release/2026, v1.2
const REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const GROUP_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const SKILL_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
// 예: skills/common/commit/SKILL.md
const SKILL_PATH_PATTERN = /^skills\/([^/]+)\/([^/]+)\/SKILL\.md$/;
// 예: common, team.v2
const PATH_PART_PATTERN = /^[A-Za-z0-9_.-]+$/;

export const SKILL_BRANCH_PREFIX = "skills/";

export function isRepositoryName(value: string): boolean {
  const isDotName = value.endsWith("/.") || value.endsWith("/..");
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

export function getNewNameProblem(name: string, names: string[]): string | null {
  if (!isSkillName(name)) {
    return "이름은 영문 소문자, 숫자, - 로 짓고 영문 소문자나 숫자로 시작해 주세요.";
  }
  if (names.includes(name)) {
    return "이미 있는 이름이에요. 그룹이 달라도 이름은 겹치면 안 돼요.";
  }
  return null;
}

export function makeSkillBranchName(action: SkillAction, name: string, now: Date): string {
  const seconds = Math.floor(now.getTime() / 1000);
  return `${SKILL_BRANCH_PREFIX}${action}-${name}-${seconds}`;
}

export function splitNames(value: string | undefined): string[] {
  if (value === undefined) {
    return [];
  }
  const names = value.split(",").map((name) => name.trim());
  return names.filter((name) => name !== "");
}

export function hasSameNames(left: string[], right: string[]): boolean {
  return left.toSorted().join(",") === right.toSorted().join(",");
}

interface SkillSummary {
  name: string;
  description: string;
}

export function findSkillEntries(paths: string[]): SharedSkillEntry[] {
  const entries: SharedSkillEntry[] = [];
  for (const path of paths) {
    const match = SKILL_PATH_PATTERN.exec(path);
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

export function mergeSkills(local: SkillSummary[], shared: SkillSummary[]): SkillRow[] {
  const localNames = local.map((skill) => skill.name);
  const sharedNames = shared.map((skill) => skill.name);
  const localRows = local.map((skill) => ({
    ...skill,
    source: SkillSource.LOCAL,
    isReplacingShared: sharedNames.includes(skill.name),
  }));
  const onlyShared = shared.filter((skill) => !localNames.includes(skill.name));
  const sharedRows = onlyShared.map((skill) => ({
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

export function filterSkills<T extends { name: string; description: string; group?: string }>(skills: T[], keyword: string): T[] {
  const word = keyword.trim().toLowerCase();
  return skills.filter((skill) => {
    const searchText = `${skill.group ?? ""} ${skill.name} ${skill.description}`.toLowerCase();
    return searchText.includes(word);
  });
}

export interface SkillGroup<T> {
  group: string;
  skills: T[];
}

export function groupSkills<T extends { group: string }>(skills: T[]): SkillGroup<T>[] {
  const groupNames = [...new Set(skills.map((skill) => skill.group))];
  return groupNames.map((group) => ({
    group,
    skills: skills.filter((skill) => skill.group === group),
  }));
}

export function findSkill<T extends { group: string; name: string }>(skills: T[], group: string | undefined, name: string | undefined): T | undefined {
  if (group === undefined || name === undefined) {
    return undefined;
  }
  if (!isSkillPathPart(group) || !isLoadedSkillName(name)) {
    return undefined;
  }
  return skills.find((skill) => skill.group === group && skill.name === name);
}

export function pickSkillsInGroups<T extends { group: string }>(skills: T[], groups: string[]): T[] {
  if (groups.length === 0) {
    return skills;
  }
  return skills.filter((skill) => groups.includes(skill.group));
}
