import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { skillsVersionsOptions } from "@/features/skills/api/skill-sources";
import { type SkillsVersions } from "@/features/skills/types/skills-versions";

/** 고른 스킬 저장소의 브랜치와 태그입니다. repo 가 빈 글자면 읽지 않습니다. */
export function useGetSkillsVersions(repo: string): UseQueryResult<SkillsVersions, Error> {
  return useQuery(skillsVersionsOptions(repo));
}
