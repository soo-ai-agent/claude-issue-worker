import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchSharedSkills, type SharedSkill, sharedSkillsQueryKeys } from "@/api/shared-skills";

/** ref 의 모든 공유 스킬과 설명입니다. ref 가 빈 글자면 읽지 않습니다. */
export function useGetSharedSkills(repo: string, ref: string): UseQueryResult<readonly SharedSkill[], Error> {
  return useQuery({
    queryKey: sharedSkillsQueryKeys.list(repo, ref),
    queryFn: () => fetchSharedSkills(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}
