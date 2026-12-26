import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { repoCandidatesOptions } from "@/features/skills/api/skill-sources";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

/** 스킬 저장소로 고를 후보입니다. 「저장소 찾기」를 연 뒤에만 이 훅을 그려 요청을 보냅니다. */
export function useGetRepoCandidates(owner: string): UseQueryResult<readonly RepoCandidate[], Error> {
  return useQuery(repoCandidatesOptions(owner));
}
