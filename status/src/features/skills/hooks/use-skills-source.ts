import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useGetSharedSkills } from "@/features/skills/hooks/use-get-shared-skills";
import { useGetSkillsRepository } from "@/features/skills/hooks/use-get-skills-repository";
import type { Loaded } from "@/features/skills/types/loaded";
import type { SkillsSource } from "@/features/skills/types/skills-source";
import { makeLoaded } from "@/features/skills/utils/loaded";
import { splitNames } from "@/features/skills/utils/shared-skills";

export function useSkillsSource(values: Readonly<Record<string, string>>): SkillsSource {
  const repo: string = values.CLAUDE_SKILLS_REPO ?? "";
  const pinnedRef: string = values.CLAUDE_SKILLS_REF ?? "";
  const groupsText: string | undefined = values.CLAUDE_SKILLS_GROUPS;
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(repo);
  const skillsRepository: SkillsRepository | null = repositoryQuery.data ?? null;
  const readRef: string = pinnedRef !== "" ? pinnedRef : skillsRepository?.repository.default_branch ?? "";
  const sharedQuery: UseQueryResult<readonly SharedSkill[], Error> = useGetSharedSkills(skillsRepository === null ? "" : repo, readRef);

  const groups: readonly string[] = useMemo((): readonly string[] => splitNames(groupsText), [groupsText]);
  const repository: Loaded<SkillsRepository | null> = useMemo(
    (): Loaded<SkillsRepository | null> => makeLoaded(repositoryQuery.isPending, repositoryQuery.isLoadingError, repositoryQuery.error, repositoryQuery.data),
    [repositoryQuery.isPending, repositoryQuery.isLoadingError, repositoryQuery.error, repositoryQuery.data],
  );
  const shared: Loaded<readonly SharedSkill[]> = useMemo(
    (): Loaded<readonly SharedSkill[]> => makeLoaded(sharedQuery.isPending, sharedQuery.isLoadingError, sharedQuery.error, sharedQuery.data),
    [sharedQuery.isPending, sharedQuery.isLoadingError, sharedQuery.error, sharedQuery.data],
  );
  return useMemo(
    (): SkillsSource => ({ repo: repo, pinnedRef: pinnedRef, groups: groups, readRef: readRef, repository: repository, shared: shared }),
    [repo, pinnedRef, groups, readRef, repository, shared],
  );
}
