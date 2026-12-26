import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { useGetRepoSearch } from "@/features/skills/hooks/use-get-repo-search";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

// GitHub 검색은 1분에 30번까지라 입력을 멈춘 뒤에만 보낸다
const SEARCH_DELAY_MS: number = 500;

export function useSearchRepos(owner: string, term: string): UseQueryResult<readonly RepoCandidate[], Error> {
  const [delayedTerm, setDelayedTerm] = useState<string>("");
  useEffect(() => {
    const timer: number = window.setTimeout((): void => setDelayedTerm(term), SEARCH_DELAY_MS);
    return (): void => window.clearTimeout(timer);
  }, [term]);
  return useGetRepoSearch(owner, delayedTerm, delayedTerm !== "" && delayedTerm === term);
}
