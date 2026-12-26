import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { makeIssueCards, getCardsNeedingPerson } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";
import type { Thread } from "@/types/thread";

export interface IssuesHeaderView {
  readonly summary: string;
  readonly personCount: number;
  readonly openDraftCount: number;
}

function isOpenDraft(thread: Thread): boolean {
  return thread.turns.length > 0 && thread.issue === undefined;
}

export function useIssuesHeader(): IssuesHeaderView {
  const threadsQuery: UseQueryResult<readonly Thread[], Error> = useGetDraftThreads();
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const openDraftCount: number = (threadsQuery.data ?? []).filter(isOpenDraft).length;
  if (boardQuery.data === undefined) {
    return { summary: "Claude 에게 맡긴 이슈예요.", personCount: 0, openDraftCount: openDraftCount };
  }
  const cards: IssueCard[] = makeIssueCards(boardQuery.data);
  const openCount: number = cards.filter((card: IssueCard): boolean => card.state.stage !== Stage.CLOSED).length;
  return {
    summary: `열린 이슈 ${openCount}개, 닫힌 이슈 ${cards.length - openCount}개예요.`,
    personCount: getCardsNeedingPerson(cards).length,
    openDraftCount: openDraftCount,
  };
}
