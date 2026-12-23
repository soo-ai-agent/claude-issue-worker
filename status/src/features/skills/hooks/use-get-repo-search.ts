import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { searchRepoCandidates, skillSourceQueryKeys } from "@/api/skill-sources";
import { STALE_MS } from "@/config/dashboard";
import type { RepoCandidate } from "@/features/skills/utils/skill-source";

/** owner 의 저장소를 이름으로 찾은 결과입니다. isEnabled 가 false 면 찾지 않습니다. */
export function useGetRepoSearch(owner: string, term: string, isEnabled: boolean): UseQueryResult<readonly RepoCandidate[], Error> {
  return useQuery({
    queryKey: skillSourceQueryKeys.search(owner, term),
    queryFn: () => searchRepoCandidates(owner, term),
    enabled: isEnabled,
    staleTime: STALE_MS.repoCandidates,
  });
}
