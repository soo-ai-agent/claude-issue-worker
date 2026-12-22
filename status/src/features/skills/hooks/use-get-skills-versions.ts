import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchSkillsVersions, type SkillsVersions, skillSourceQueryKeys } from "@/api/skill-sources";

/** 고른 스킬 저장소의 브랜치와 태그입니다. repo 가 빈 글자면 읽지 않습니다. */
export function useGetSkillsVersions(repo: string): UseQueryResult<SkillsVersions, Error> {
  return useQuery({
    queryKey: skillSourceQueryKeys.versions(repo),
    queryFn: () => fetchSkillsVersions(repo),
    enabled: repo !== "",
    staleTime: 60_000,
  });
}
