import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { repoSearchOptions } from "@/features/skills/api/skill-sources";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

export function useGetRepoSearch(owner: string, term: string, isEnabled: boolean): UseQueryResult<readonly RepoCandidate[], Error> {
  return useQuery(repoSearchOptions(owner, term, isEnabled));
}
