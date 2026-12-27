// 공유 스킬의 이름을 확인하고, 목록을 찾고 묶고 합친다
// 이 이름들은 GitHub 주소와 엔진의 경로, 셸에 그대로 들어가므로 정해진 모양만 받는다
import { getSkillDescription } from "@/lib/github/setup";
import {
  type SelectedSkill,
  type SharedSkillEntry,
  type SkillAction,
  type SkillRow,
  SkillSource,
} from "@/features/skills/types";

// 예: soo-ai-agent/agent-skills
const REPOSITORY_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\/[A-Za-z0-9_.-]+$/;
// 브랜치, 태그, 커밋. 예: main, release/2026, v1.2
const REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const GROUP_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const SKILL_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
// 예: skills/common/commit/SKILL.md
const SKILL_PATH_PATTERN = /^skills\/([^/]+)\/([^/]+)\/SKILL\.md$/;
// 머리말의 이름 줄. 예: name: commit
const NAME_LINE_PATTERN = /^name:[ \t]*(.*)$/m;

// 역할마다 늘 싣는 스킬을 적는 설정 이름
const ROLE_SKILL_SETTINGS: [string, string][] = [
  ["CLAUDE_WORK_SKILLS", "일꾼"],
  ["CLAUDE_TEST_SKILLS", "테스터"],
  ["CLAUDE_REVIEW_SKILLS", "리뷰어"],
];

export function isRepositoryName(value: string): boolean {
  const isDotName = value.endsWith("/.") || value.endsWith("/..");
  return REPOSITORY_PATTERN.test(value) && !isDotName;
}

export function checkSkillsRepository(value: string): string | null {
  if (value === "" || isRepositoryName(value)) {
    return null;
  }
  return "소유자/저장소 모양으로 적어 주세요.";
}

export function checkSkillsRef(value: string): string | null {
  const isSafe = REF_PATTERN.test(value) && !value.includes("..") && !value.endsWith("/");
  if (value === "" || isSafe) {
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
  return /^[A-Za-z0-9_.-]+$/.test(value) && value !== "." && value !== "..";
}

// 엔진은 . 으로 시작하는 폴더의 스킬을 싣지 않는다
export function isLoadedSkillName(value: string): boolean {
  return isSkillPathPart(value) && !value.startsWith(".");
}

export function checkNewSkillName(name: string, names: string[]): string | null {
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
  return `skills/${action}-${name}-${seconds}`;
}

// 설정에 쉼표로 이어 적은 이름들을 나눈다. 예: "a, b" 는 [a, b]
export function splitNames(value: string | undefined): string[] {
  if (value === undefined) {
    return [];
  }
  const names = value.split(",").map((name) => name.trim());
  return names.filter((name) => name !== "");
}

// 차례는 달라도 같은 이름들인지 본다
export function hasSameNames(left: string[], right: string[]): boolean {
  return left.toSorted().join(",") === right.toSorted().join(",");
}

interface SkillSummary {
  name: string;
  description: string;
}

export function readNameAndDescription(text: string): SkillSummary {
  const head = text.startsWith("---") ? text.split("\n---")[0] : "";
  const nameLine = NAME_LINE_PATTERN.exec(head);
  const quotedName = nameLine === null ? "" : nameLine[1].trim();
  const name = quotedName.replace(/^["']|["']$/g, "");
  return { name, description: getSkillDescription(text) };
}

// 저장소의 파일 목록에서 스킬 폴더를 찾아 그룹, 이름 차례로 늘어놓는다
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

// 작업 저장소의 스킬과 공유 스킬을 한 목록으로 합친다. 이름이 같으면 작업 저장소의 것만 남긴다
export function mergeSkills(local: SkillSummary[], shared: SkillSummary[]): SkillRow[] {
  const localNames = local.map((skill) => skill.name);
  const sharedNames = shared.map((skill) => skill.name);
  const localRows = local.map((skill) => ({
    ...skill,
    source: SkillSource.LOCAL,
    overridesShared: sharedNames.includes(skill.name),
  }));
  const onlyShared = shared.filter((skill) => !localNames.includes(skill.name));
  const sharedRows = onlyShared.map((skill) => ({
    ...skill,
    source: SkillSource.SHARED,
    overridesShared: false,
  }));
  return [...localRows, ...sharedRows];
}

export function makeSkillTemplate(name: string, description: string): string {
  return `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\n---\n\n# ${name}\n\n이 스킬을 쓸 때 지킬 규칙을 적어 주세요.\n`;
}

export function makePurposeTemplate(name: string): string {
  return `# ${name} 의 근거\n\n- 출처: \n- 맡는 일: \n- 맡지 않는 일: \n- 모델 한정 주의: 없음\n`;
}

export function findRolesUsingSkill(values: Record<string, string>, name: string): string[] {
  const usingRoles = ROLE_SKILL_SETTINGS.filter(([setting]) => {
    return splitNames(values[setting]).includes(name);
  });
  return usingRoles.map(([, role]) => role);
}

interface RoleSelection {
  // 설정 이름. 예: CLAUDE_WORK_SKILLS
  setting: string;
  role: string;
  selected: SelectedSkill[];
}

// 역할마다 고른 스킬. 아직 저장하지 않은 고른 값(edited)이 있으면 저장된 값보다 먼저 쓴다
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

export function filterSkills<T extends { name: string; description: string; group?: string }>(
  skills: T[],
  keyword: string,
): T[] {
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

// 그룹과 이름은 주소에 적힌 글이라 모양이 맞을 때만 찾는다
export function findSkill<T extends { group: string; name: string }>(
  skills: T[],
  group: string | undefined,
  name: string | undefined,
): T | undefined {
  if (group === undefined || name === undefined) {
    return undefined;
  }
  if (!isSkillPathPart(group) || !isLoadedSkillName(name)) {
    return undefined;
  }
  return skills.find((skill) => skill.group === group && skill.name === name);
}

// 그룹을 고르지 않았으면 모든 스킬을 쓴다
export function pickSkillsInGroups<T extends { group: string }>(
  skills: T[],
  groups: string[],
): T[] {
  if (groups.length === 0) {
    return skills;
  }
  return skills.filter((skill) => groups.includes(skill.group));
}
