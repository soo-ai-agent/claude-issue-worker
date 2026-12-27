import { localSkillsOptions } from "@/lib/github/setup";
import { settingsFileOptions } from "@/lib/github/settings";
import { useQuery } from "@tanstack/react-query";
import { useSkillsSource } from "@/features/skills/hooks/use-skills-source";
import { mergeSkills, pickSkillsInGroups } from "@/features/skills/utils/shared-skills";
import type { SharedSkill, SkillRow } from "@/features/skills/types";

export type RoleSkillsView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      values: Record<string, string>;
      skills: SkillRow[];
      repositoryError: Error | null;
      sharedError: Error | null;
      unreadableRepo: string | null;
    };

const NO_VALUES: Record<string, string> = {};

export function useRoleSkills(): RoleSkillsView {
  const settingsQuery = useQuery(settingsFileOptions());
  const values = settingsQuery.data?.values ?? NO_VALUES;
  const addDirs = settingsQuery.data === undefined ? undefined : (values.CLAUDE_ADD_DIRS ?? "");
  const skillsQuery = useQuery(localSkillsOptions(addDirs));
  const source = useSkillsSource(values);

  if (settingsQuery.isLoadingError) {
    return { status: "error", error: settingsQuery.error };
  }
  if (skillsQuery.isPending || settingsQuery.isPending) {
    return { status: "pending" };
  }
  if (skillsQuery.isLoadingError) {
    return { status: "error", error: skillsQuery.error };
  }
  const hasRepository = source.repository.status === "success" && source.repository.data !== null;
  const isSourcePending =
    source.repository.status === "pending" || (hasRepository && source.shared.status === "pending");
  if (source.repo !== "" && isSourcePending) {
    return { status: "pending" };
  }
  const shared: SharedSkill[] = source.shared.status === "success" ? source.shared.data : [];
  return {
    status: "success",
    values,
    skills: mergeSkills(skillsQuery.data, pickSkillsInGroups(shared, source.groups)),
    repositoryError: source.repository.status === "error" ? source.repository.error : null,
    sharedError: source.shared.status === "error" ? source.shared.error : null,
    unreadableRepo:
      source.repository.status === "success" && source.repository.data === null
        ? source.repo
        : null,
  };
}
