import type { SharedSkill, SkillChange } from "@/api/shared-skills";
import { namesOf, SkillAction } from "@/features/settings/utils/shared-skills";

/** 저장된 값과 달라진 칸만 고릅니다. 설정 파일에 보낼 내용이에요. */
export function changedSettings(edited: Readonly<Record<string, string>>, saved: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(edited).filter(([name, value]: [string, string]) => value !== (saved[name] ?? "")),
  );
}

/**
 * 역할마다 고른 스킬 이름들을 설정 파일에 적는 모양(쉼표로 이은 글)으로 바꿉니다.
 * 저장된 값과 같은 스킬을 고른 역할은 뺍니다. 체크했다가 다시 풀면 바뀐 것이 없어요.
 */
export function roleSkillSettings(
  edited: Readonly<Record<string, readonly string[]>>,
  saved: Readonly<Record<string, string>>,
): Record<string, string> {
  // ponytail: 순서만 다른 것은 같은 것으로 본다. 엔진은 스킬을 싣는 순서를 따지지 않는다
  const sorted = (names: readonly string[]): string => names.toSorted().join(",");
  return Object.fromEntries(
    Object.entries(edited)
      .filter(([name, names]: [string, readonly string[]]) => sorted(names) !== sorted(namesOf(saved[name])))
      .map(([name, names]: [string, readonly string[]]) => [name, names.join(",")]),
  );
}

/** 공유 스킬 저장소 연결을 설정 파일에 적는 값입니다. 연결을 끄면(repo 가 빈 글자) 버전과 그룹도 비웁니다. */
export function skillsConnectionSettings(repo: string, ref: string, groups: readonly string[]): Record<string, string> {
  const isOff: boolean = repo === "";
  return {
    CLAUDE_SKILLS_REPO: repo,
    CLAUDE_SKILLS_REF: isOff ? "" : ref,
    CLAUDE_SKILLS_GROUPS: isOff ? "" : groups.join(","),
  };
}

/** 공유 스킬 하나를 지우는 PR 의 내용입니다. */
export function deleteSkillChange(repo: string, skill: SharedSkill): SkillChange {
  return { repo: repo, action: SkillAction.DELETE, group: skill.group, name: skill.name, files: [] };
}
