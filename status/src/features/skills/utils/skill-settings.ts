import type { SkillChange } from "@/features/skills/types/skill-change";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { namesOf } from "@/features/skills/utils/shared-skills";
import { SkillAction } from "@/features/skills/types/skill-action";

/**
 * 역할마다 고른 스킬 이름들을 설정 파일에 적는 모양(쉼표로 이은 글)으로 바꿉니다.
 * 저장된 값과 같은 스킬을 고른 역할은 뺍니다. 체크했다가 다시 풀면 바뀐 것이 없어요.
 */
export function roleSkillSettings(edited: Readonly<Record<string, readonly string[]>>, saved: Readonly<Record<string, string>>): Record<string, string> {
  // ponytail: 순서만 다른 것은 같은 것으로 본다. 엔진은 스킬을 싣는 순서를 따지지 않는다
  const sorted = (names: readonly string[]): string => names.toSorted().join(",");
  return Object.fromEntries(
    Object.entries(edited)
      .filter(([name, names]: [string, readonly string[]]): boolean => sorted(names) !== sorted(namesOf(saved[name])))
      .map(([name, names]: [string, readonly string[]]): [string, string] => [name, names.join(",")]),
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

/** 엔진이 실을 스킬 그룹을 설정 파일에 적는 값입니다. */
export function skillsGroupsSettings(groups: readonly string[]): Record<string, string> {
  return { CLAUDE_SKILLS_GROUPS: groups.join(",") };
}

/** 공유 스킬 저장소의 버전만 바꿀 때 설정 파일에 적는 값입니다. */
export function skillsRefSettings(ref: string): Record<string, string> {
  return { CLAUDE_SKILLS_REF: ref };
}
