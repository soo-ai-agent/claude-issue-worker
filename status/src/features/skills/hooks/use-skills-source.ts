import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useGetSharedSkills } from "@/features/skills/hooks/use-get-shared-skills";
import { useGetSkillsRepository } from "@/features/skills/hooks/use-get-skills-repository";
import type { Loaded } from "@/features/skills/types/loaded";
import type { SkillsSource } from "@/features/skills/types/skills-source";
import { loadedOf } from "@/features/skills/utils/loaded";
import { namesOf } from "@/features/skills/utils/shared-skills";

/**
 * 설정 값에서 공유 스킬 저장소를 읽고, 저장소가 있으면 그 버전의 스킬 목록을 읽습니다.
 * 돌려주는 값은 Context 에 넣으므로 안의 값이 바뀔 때만 새 객체가 되게 useMemo 로 묶어요.
 */
export function useSkillsSource(values: Readonly<Record<string, string>>): SkillsSource {
  const repo: string = values.CLAUDE_SKILLS_REPO ?? "";
  const pinnedRef: string = values.CLAUDE_SKILLS_REF ?? "";
  const groupsText: string | undefined = values.CLAUDE_SKILLS_GROUPS;
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(repo);
  const skillsRepository: SkillsRepository | null = repositoryQuery.data ?? null;
  // 버전을 비우면 엔진처럼 기본 브랜치를 읽는다
  const readRef: string = pinnedRef !== "" ? pinnedRef : skillsRepository?.repository.default_branch ?? "";
  const sharedQuery: UseQueryResult<readonly SharedSkill[], Error> = useGetSharedSkills(skillsRepository === null ? "" : repo, readRef);

  const groups: readonly string[] = useMemo((): readonly string[] => namesOf(groupsText), [groupsText]);
  const repository: Loaded<SkillsRepository | null> = useMemo(
    (): Loaded<SkillsRepository | null> => loadedOf(repositoryQuery.isPending, repositoryQuery.isLoadingError, repositoryQuery.error, repositoryQuery.data),
    [repositoryQuery.isPending, repositoryQuery.isLoadingError, repositoryQuery.error, repositoryQuery.data],
  );
  const shared: Loaded<readonly SharedSkill[]> = useMemo(
    (): Loaded<readonly SharedSkill[]> => loadedOf(sharedQuery.isPending, sharedQuery.isLoadingError, sharedQuery.error, sharedQuery.data),
    [sharedQuery.isPending, sharedQuery.isLoadingError, sharedQuery.error, sharedQuery.data],
  );
  return useMemo(
    (): SkillsSource => ({ repo: repo, pinnedRef: pinnedRef, groups: groups, readRef: readRef, repository: repository, shared: shared }),
    [repo, pinnedRef, groups, readRef, repository, shared],
  );
}
