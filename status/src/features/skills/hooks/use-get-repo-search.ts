import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { repoSearchOptions } from "@/features/skills/api/skill-sources";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

/** owner 의 저장소를 이름으로 찾은 결과입니다. isEnabled 가 false 면 찾지 않습니다. */
export function useGetRepoSearch(owner: string, term: string, isEnabled: boolean): UseQueryResult<readonly RepoCandidate[], Error> {
  return useQuery(repoSearchOptions(owner, term, isEnabled));
}
