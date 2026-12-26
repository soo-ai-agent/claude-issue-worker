import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { REPOSITORY } from "@/config/dashboard";
import { useGetRepoCandidates } from "@/features/skills/hooks/use-get-repo-candidates";
import { useSearchRepos } from "@/features/skills/hooks/use-search-repos";
import { checkSkillsRepository } from "@/features/skills/utils/shared-skills";
import { filterCandidates, sortCandidates, readRepoName, cleanSearchTerm, shouldSearchMore } from "@/features/skills/utils/skill-source";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";

const OWNER: string = REPOSITORY.split("/")[0];

export interface RepoPickerView {
  readonly isListFailed: boolean;
  readonly term: string;
  readonly changeTerm: (term: string) => void;
  readonly rows: readonly RankedCandidate[];
  readonly statusText: string;
  readonly isEmpty: boolean;
  readonly typed: string;
  readonly changeTyped: (typed: string) => void;
  readonly pickTyped: () => void;
  readonly problem: string | null;
}

export function useRepoPicker(connected: string, onPick: (repo: string) => void): RepoPickerView {
  const [term, setTerm] = useState<string>("");
  const [typed, setTyped] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);
  const candidatesQuery: UseQueryResult<readonly RepoCandidate[], Error> = useGetRepoCandidates(OWNER);
  const candidates: readonly RepoCandidate[] = candidatesQuery.data ?? [];
  const listedCount: number = filterCandidates(candidates, term).length;
  const searchTerm: string = candidatesQuery.isPending || !shouldSearchMore(candidates.length, listedCount) ? "" : cleanSearchTerm(term);
  const searchQuery: UseQueryResult<readonly RepoCandidate[], Error> = useSearchRepos(OWNER, searchTerm);
  const found: readonly RepoCandidate[] = searchTerm === "" ? [] : searchQuery.data ?? [];
  const rows: RankedCandidate[] = filterCandidates(sortCandidates([...candidates, ...found], connected), term);
  const isSearching: boolean = searchTerm !== "" && searchQuery.data === undefined && !searchQuery.isError;
  const hasSearchFailed: boolean = searchTerm !== "" && searchQuery.isError;
  const isListFailed: boolean = candidatesQuery.isError;

  function pickTyped(): void {
    const name: string = readRepoName(typed);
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
