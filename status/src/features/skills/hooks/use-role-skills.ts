import type { UseQueryResult } from "@tanstack/react-query";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { useGetSettings } from "@/features/skills/hooks/use-get-settings";
import { useGetSkills } from "@/features/skills/hooks/use-get-skills";
import { useSkillsSource } from "@/features/skills/hooks/use-skills-source";
import type { SkillsSource } from "@/features/skills/types/skills-source";
import { mergeSkills, skillsInGroups } from "@/features/skills/utils/shared-skills";
import type { SkillRow } from "@/features/skills/types/skill-row";
import type { SettingsFile } from "@/lib/github/settings";
import type { Skill } from "@/lib/github/setup";

export type RoleSkillsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly values: Readonly<Record<string, string>>;
    // 역할에게 실을 수 있는 로컬과 공유 스킬
    readonly skills: readonly SkillRow[];
    // 공유 스킬 저장소나 그 스킬 목록을 읽지 못한 까닭. 못 읽어도 로컬 스킬은 고를 수 있다
    readonly repositoryError: Error | null;
    readonly sharedError: Error | null;
    // 연결한 저장소가 없거나 토큰이 볼 수 없으면 그 이름, 아니면 null
    readonly unreadableRepo: string | null;
  };

// 설정을 읽기 전에 쓰는 빈 값. 렌더마다 새 객체가 되지 않게 한 번만 만든다
const NO_VALUES: Readonly<Record<string, string>> = {};

/** 역할마다 늘 읽을 스킬을 고르는 데 쓸 설정 값과 스킬 목록입니다. */
export function useRoleSkills(): RoleSkillsView {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const values: Readonly<Record<string, string>> = settingsQuery.data?.values ?? NO_VALUES;
  // 어느 폴더를 읽을지 설정에 적혀 있어, 설정을 읽은 뒤에 읽는다
  const skillsQuery: UseQueryResult<readonly Skill[], Error> = useGetSkills(settingsQuery.data === undefined ? undefined : values.CLAUDE_ADD_DIRS ?? "");
  const source: SkillsSource = useSkillsSource(values);

  // 설정을 한 번도 받지 못하고 실패했다
  if (settingsQuery.isLoadingError) {
    return { status: "error", error: settingsQuery.error };
  }
  // 설정이나 로컬 스킬을 아직 받는 중이다
  if (skillsQuery.isPending || settingsQuery.isPending) {
    return { status: "pending" };
  }
  if (skillsQuery.isLoadingError) {
    return { status: "error", error: skillsQuery.error };
  }
  // 공유 스킬을 읽는 동안 고른 공유 스킬이 「찾지 못함」으로 보이지 않게 기다린다
  const hasRepository: boolean = source.repository.status === "success" && source.repository.data !== null;
  if (source.repo !== "" && (source.repository.status === "pending" || (hasRepository && source.shared.status === "pending"))) {
    return { status: "pending" };
  }
  const shared: readonly SharedSkill[] = source.shared.status === "success" ? source.shared.data : [];
  return {
    status: "success",
    values: values,
    skills: mergeSkills(skillsQuery.data, skillsInGroups(shared, source.groups)),
    repositoryError: source.repository.status === "error" ? source.repository.error : null,
    sharedError: source.shared.status === "error" ? source.shared.error : null,
    unreadableRepo: source.repository.status === "success" && source.repository.data === null ? source.repo : null,
  };
}
