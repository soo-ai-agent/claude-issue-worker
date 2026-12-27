import { useMemo } from "react";
import { useGetSharedSkills } from "@/features/skills/hooks/use-get-shared-skills";
import { useGetSkillsRepository } from "@/features/skills/hooks/use-get-skills-repository";
import type { SkillsSource } from "@/features/skills/types/skills-source";
import { makeLoaded } from "@/features/skills/utils/loaded";
import { splitNames } from "@/features/skills/utils/shared-skills";

export function useSkillsSource(values: Record<string, string>): SkillsSource {
  const repo = values.CLAUDE_SKILLS_REPO ?? "";
  const pinnedRef = values.CLAUDE_SKILLS_REF ?? "";
  const groupsText = values.CLAUDE_SKILLS_GROUPS;
  const repositoryQuery = useGetSkillsRepository(repo);
  const skillsRepository = repositoryQuery.data ?? null;
  const readRef =
    pinnedRef !== "" ? pinnedRef : (skillsRepository?.repository.default_branch ?? "");
  const sharedQuery = useGetSharedSkills(skillsRepository === null ? "" : repo, readRef);

  const groups = useMemo(() => splitNames(groupsText), [groupsText]);
  const repository = useMemo(
    () =>
      makeLoaded(
        repositoryQuery.isPending,
        repositoryQuery.isLoadingError,
        repositoryQuery.error,
        repositoryQuery.data,
      ),
    [
      repositoryQuery.isPending,
      repositoryQuery.isLoadingError,
      repositoryQuery.error,
      repositoryQuery.data,
    ],
  );
  const shared = useMemo(
    () =>
      makeLoaded(
        sharedQuery.isPending,
        sharedQuery.isLoadingError,
        sharedQuery.error,
        sharedQuery.data,
      ),
    [sharedQuery.isPending, sharedQuery.isLoadingError, sharedQuery.error, sharedQuery.data],
  );
  return useMemo(
    (): SkillsSource => ({ repo, pinnedRef, groups, readRef, repository, shared }),
    [repo, pinnedRef, groups, readRef, repository, shared],
  );
}
