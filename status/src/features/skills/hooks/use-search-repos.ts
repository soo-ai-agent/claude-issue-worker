import { repoSearchOptions } from "@/features/skills/api/skill-sources";
import { useQuery } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import type { RepoCandidate } from "@/features/skills/types";

// GitHub 검색은 1분에 30번까지라 입력을 멈춘 뒤에만 보낸다
const SEARCH_DELAY_MS = 500;

export function useSearchRepos(
  owner: string,
  term: string,
): UseQueryResult<RepoCandidate[], Error> {
  const [delayedTerm, setDelayedTerm] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setDelayedTerm(term), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [term]);
  return useQuery(
    repoSearchOptions(owner, delayedTerm, delayedTerm !== "" && delayedTerm === term),
  );
}
