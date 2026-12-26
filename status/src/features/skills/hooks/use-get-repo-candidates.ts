import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { repoCandidatesOptions } from "@/features/skills/api/skill-sources";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

export function useGetRepoCandidates(owner: string): UseQueryResult<readonly RepoCandidate[], Error> {
  return useQuery(repoCandidatesOptions(owner));
}
