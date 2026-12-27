import { boardOptions } from "@/lib/github/board";
import { useQuery } from "@tanstack/react-query";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { makeIssueCards, getCardsNeedingPerson } from "@/features/dashboard/utils/stage";
import { Stage } from "@/features/dashboard/types";
import type { Thread } from "@/types/shared";

export interface IssuesHeaderView {
  summary: string;
  personCount: number;
  openDraftCount: number;
}

function isOpenDraft(thread: Thread): boolean {
  return thread.turns.length > 0 && thread.issue === undefined;
}

export function useIssuesHeader(): IssuesHeaderView {
  const threadsQuery = useGetDraftThreads();
  const boardQuery = useQuery(boardOptions());
  const openDraftCount = (threadsQuery.data ?? []).filter(isOpenDraft).length;
  if (boardQuery.data === undefined) {
    return { summary: "Claude 에게 맡긴 이슈예요.", personCount: 0, openDraftCount };
  }
  const cards = makeIssueCards(boardQuery.data);
  const openCount = cards.filter((card) => card.state.stage !== Stage.CLOSED).length;
  return {
    summary: `열린 이슈 ${openCount}개, 닫힌 이슈 ${cards.length - openCount}개예요.`,
    personCount: getCardsNeedingPerson(cards).length,
    openDraftCount,
  };
}
