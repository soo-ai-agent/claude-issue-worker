import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { RepoCandidate } from "@/features/skills/types/repo-candidate";
import { repoCandidatesOptions } from "@/features/skills/api/skill-sources";

export function useGetRepoCandidates(owner: string): UseQueryResult<RepoCandidate[], Error> {
  return useQuery(repoCandidatesOptions(owner));
}
