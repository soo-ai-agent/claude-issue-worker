import type { UseQueryResult } from "@tanstack/react-query";

import type { SharedSkill, SkillsRepository } from "@/api/shared-skills";
import { useGetSharedSkills } from "@/features/settings/hooks/use-get-shared-skills";
import { useGetSkillsRepository } from "@/features/settings/hooks/use-get-skills-repository";
import { namesOf } from "@/features/settings/utils/shared-skills";

/** 설정에 적힌 공유 스킬 저장소와, 그 저장소에서 읽은 것입니다. */
export interface SkillsSource {
  readonly repo: string;
  readonly pinnedRef: string;
  readonly groups: readonly string[];
  // 목록과 본문을 읽는 버전(고정한 버전이나 기본 브랜치). 저장소를 읽기 전에는 빈 글자다
  readonly readRef: string;
  readonly repositoryQuery: UseQueryResult<SkillsRepository | null, Error>;
  readonly sharedQuery: UseQueryResult<readonly SharedSkill[], Error>;
}

/** 설정 값에서 공유 스킬 저장소를 읽고, 저장소가 있으면 그 버전의 스킬 목록을 읽습니다. */
export function useSkillsSource(values: Readonly<Record<string, string>>): SkillsSource {
  const repo: string = values.CLAUDE_SKILLS_REPO ?? "";
  const pinnedRef: string = values.CLAUDE_SKILLS_REF ?? "";
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(repo);
  const skillsRepository: SkillsRepository | null = repositoryQuery.data ?? null;
  // 버전을 비우면 엔진처럼 기본 브랜치를 읽는다
  const readRef: string = pinnedRef !== "" ? pinnedRef : skillsRepository?.repository.default_branch ?? "";
  const sharedQuery: UseQueryResult<readonly SharedSkill[], Error> = useGetSharedSkills(skillsRepository === null ? "" : repo, readRef);
  return {
    repo: repo,
    pinnedRef: pinnedRef,
    groups: namesOf(values.CLAUDE_SKILLS_GROUPS),
    readRef: readRef,
    repositoryQuery: repositoryQuery,
    sharedQuery: sharedQuery,
  };
}
