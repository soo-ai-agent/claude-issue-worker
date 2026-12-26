import type { UseQueryResult } from "@tanstack/react-query";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { useGetSettings } from "@/features/skills/hooks/use-get-settings";
import { useGetSkills } from "@/features/skills/hooks/use-get-skills";
import { useSkillsSource } from "@/features/skills/hooks/use-skills-source";
import type { SkillsSource } from "@/features/skills/types/skills-source";
import { mergeSkills, pickSkillsInGroups } from "@/features/skills/utils/shared-skills";
import type { SkillRow } from "@/features/skills/types/skill-row";
import type { SettingsFile } from "@/lib/github/settings";
import type { Skill } from "@/lib/github/setup";

export type RoleSkillsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly values: Readonly<Record<string, string>>;
    readonly skills: readonly SkillRow[];
    readonly repositoryError: Error | null;
    readonly sharedError: Error | null;
    readonly unreadableRepo: string | null;
  };

const NO_VALUES: Readonly<Record<string, string>> = {};

export function useRoleSkills(): RoleSkillsView {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const values: Readonly<Record<string, string>> = settingsQuery.data?.values ?? NO_VALUES;
  const addDirs: string | undefined = settingsQuery.data === undefined ? undefined : values.CLAUDE_ADD_DIRS ?? "";
  const skillsQuery: UseQueryResult<readonly Skill[], Error> = useGetSkills(addDirs);
  const source: SkillsSource = useSkillsSource(values);

  if (settingsQuery.isLoadingError) {
    return { status: "error", error: settingsQuery.error };
  }
  if (skillsQuery.isPending || settingsQuery.isPending) {
    return { status: "pending" };
  }
  if (skillsQuery.isLoadingError) {
    return { status: "error", error: skillsQuery.error };
  }
  const hasRepository: boolean = source.repository.status === "success" && source.repository.data !== null;
  const isSourcePending: boolean = source.repository.status === "pending" || (hasRepository && source.shared.status === "pending");
  if (source.repo !== "" && isSourcePending) {
    return { status: "pending" };
  }
  const shared: readonly SharedSkill[] = source.shared.status === "success" ? source.shared.data : [];
  return {
    status: "success",
    values: values,
    skills: mergeSkills(skillsQuery.data, pickSkillsInGroups(shared, source.groups)),
    repositoryError: source.repository.status === "error" ? source.repository.error : null,
    sharedError: source.shared.status === "error" ? source.shared.error : null,
    unreadableRepo: source.repository.status === "success" && source.repository.data === null ? source.repo : null,
  };
}
