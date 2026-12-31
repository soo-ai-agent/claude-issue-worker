import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { RepoCandidate } from "@/features/skills/types/repo-candidate";
import { repoSearchOptions } from "@/features/skills/api/skill-sources";

export function useGetRepoSearch(owner: string, term: string, isEnabled: boolean): UseQueryResult<RepoCandidate[], Error> {
  return useQuery(repoSearchOptions(owner, term, isEnabled));
}
