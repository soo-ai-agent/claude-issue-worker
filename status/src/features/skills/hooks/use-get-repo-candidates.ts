import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchRepoCandidates, skillSourceQueryKeys } from "@/api/skill-sources";
import { STALE_MS } from "@/config/dashboard";
import type { RepoCandidate } from "@/features/skills/utils/skill-source";

/** 스킬 저장소로 고를 후보입니다. 「저장소 찾기」를 연 뒤에만 이 훅을 그려 요청을 보냅니다. */
export function useGetRepoCandidates(owner: string): UseQueryResult<readonly RepoCandidate[], Error> {
  return useQuery({
    queryKey: skillSourceQueryKeys.candidates(owner),
    queryFn: () => fetchRepoCandidates(owner),
    staleTime: STALE_MS.repoCandidates,
  });
}
