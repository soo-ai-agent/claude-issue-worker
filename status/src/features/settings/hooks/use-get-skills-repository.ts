import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchSkillsRepository, type SkillsRepository, sharedSkillsQueryKeys } from "@/api/shared-skills";

/** repo 가 빈 글자면 읽지 않습니다. */
export function useGetSkillsRepository(repo: string): UseQueryResult<SkillsRepository | null, Error> {
  return useQuery({
    queryKey: sharedSkillsQueryKeys.repository(repo),
    queryFn: () => fetchSkillsRepository(repo),
    enabled: repo !== "",
  });
}
