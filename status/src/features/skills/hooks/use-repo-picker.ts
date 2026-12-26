import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { REPOSITORY } from "@/config/dashboard";
import { useGetRepoCandidates } from "@/features/skills/hooks/use-get-repo-candidates";
import { useSearchRepos } from "@/features/skills/hooks/use-search-repos";
import { checkSkillsRepository } from "@/features/skills/utils/shared-skills";
import { filterCandidates, rankCandidates, repoNameOf, searchTermOf, shouldSearchMore } from "@/features/skills/utils/skill-source";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

// 지금 작업 저장소의 주인(조직이나 사용자). 그 주인의 저장소를 후보와 검색 범위로 쓴다
const OWNER: string = REPOSITORY.split("/")[0];

export interface RepoPickerView {
  // 목록을 읽지 못했다. 이때는 주소를 직접 적는 칸만 쓴다
  readonly isListFailed: boolean;
  readonly term: string;
  readonly changeTerm: (term: string) => void;
  readonly rows: readonly RankedCandidate[];
  // 목록 아래 알림 자리에 적을 글
  readonly statusText: string;
  // 고를 줄이 없어 직접 적는 칸을 펼쳐 둘지
  readonly isEmpty: boolean;
  readonly typed: string;
  readonly changeTyped: (typed: string) => void;
  // 직접 적은 주소를 검사해, 맞으면 그 저장소를 고른다
  readonly pickTyped: () => void;
  readonly problem: string | null;
}

/**
 * GitHub 의 저장소 목록에서 스킬 저장소로 고를 줄을 만듭니다. 부르면 목록을 읽으므로, 사람이 「저장소 찾기」를 연 뒤에만 부릅니다.
 *
 * @param connected - 지금 연결된 저장소. 없으면 빈 글자.
 */
export function useRepoPicker(connected: string, onPick: (repo: string) => void): RepoPickerView {
  const [term, setTerm] = useState<string>("");
  const [typed, setTyped] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);
  const candidatesQuery: UseQueryResult<readonly RepoCandidate[], Error> = useGetRepoCandidates(OWNER);
  const candidates: readonly RepoCandidate[] = candidatesQuery.data ?? [];
  const listedCount: number = filterCandidates(candidates, term).length;
  const searchTerm: string = candidatesQuery.isPending || !shouldSearchMore(candidates.length, listedCount) ? "" : searchTermOf(term);
  const searchQuery: UseQueryResult<readonly RepoCandidate[], Error> = useSearchRepos(OWNER, searchTerm);
  // 검색 결과는 앞선 낱말의 것이 남아 있을 수 있어, 받아 둔 목록과 합친 뒤 지금 낱말로 다시 거른다
  const found: readonly RepoCandidate[] = searchTerm === "" ? [] : searchQuery.data ?? [];
  const rows: RankedCandidate[] = filterCandidates(rankCandidates([...candidates, ...found], connected), term);
  const isSearching: boolean = searchTerm !== "" && searchQuery.data === undefined && !searchQuery.isError;
  const hasSearchFailed: boolean = searchTerm !== "" && searchQuery.isError;
  const isListFailed: boolean = candidatesQuery.isError;

  function pickTyped(): void {
    const name: string = repoNameOf(typed);
    const nameProblem: string | null = name === "" ? "저장소 주소를 적어 주세요." : checkSkillsRepository(name);
    setProblem(nameProblem === null ? null : `${nameProblem} 예: soo-ai-agent/agent-skills 또는 https://github.com/soo-ai-agent/agent-skills`);
    if (nameProblem === null) {
      onPick(name);
    }
  }

  let statusText: string = "";
  if (candidatesQuery.isPending) {
    statusText = "GitHub 에서 저장소 목록을 가져오는 중이에요.";
  } else if (isSearching && rows.length === 0) {
    statusText = `목록에 없어 ${OWNER} 의 저장소에서 더 찾는 중이에요.`;
  } else if (rows.length > 0) {
    statusText = `저장소 ${rows.length}개`;
    if (hasSearchFailed) {
      statusText += " · 지금은 GitHub 에서 더 찾지 못해 받아 둔 목록만 보여 줘요.";
    }
  } else if (hasSearchFailed) {
    statusText = "지금은 GitHub 에서 더 찾지 못했어요. 잠시 뒤 다시 하거나 아래에 저장소 주소를 적어 주세요.";
  } else if (!isListFailed) {
    statusText = term.trim() === ""
      ? "지금 토큰으로 볼 수 있는 저장소가 없어요. 아래에 저장소 주소를 적어 주세요."
      : "이름이 맞는 저장소를 찾지 못했어요. 다른 조직의 저장소라면 아래에 저장소 주소를 적어 주세요.";
  }

  return {
    isListFailed: isListFailed,
    term: term,
    changeTerm: setTerm,
    rows: rows,
    statusText: statusText,
    isEmpty: !candidatesQuery.isPending && !isSearching && rows.length === 0,
    typed: typed,
    changeTyped: setTyped,
    pickTyped: pickTyped,
    problem: problem,
  };
}
