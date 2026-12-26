import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { useGetRepoSearch } from "@/features/skills/hooks/use-get-repo-search";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

// GitHub 검색은 1분에 30번까지라, 입력을 멈춘 뒤 한 번만 보낸다
const SEARCH_DELAY_MS: number = 500;

/** owner 의 저장소를 이름으로 찾습니다. term 이 빈 글자면 찾지 않습니다. */
export function useSearchRepos(owner: string, term: string): UseQueryResult<readonly RepoCandidate[], Error> {
  const [settled, setSettled] = useState<string>("");
  useEffect(() => {
    const timer: number = window.setTimeout((): void => setSettled(term), SEARCH_DELAY_MS);
    return (): void => window.clearTimeout(timer);
  }, [term]);
  // 입력이 멈춰 settled 가 따라온 뒤에만 보낸다
  return useGetRepoSearch(owner, settled, settled !== "" && settled === term);
}
