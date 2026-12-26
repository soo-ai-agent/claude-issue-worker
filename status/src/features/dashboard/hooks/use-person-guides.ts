import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { getCardsNeedingComments, makePersonGuides } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { personCommentsOptions } from "@/lib/github/issue";
import type { Board } from "@/types/board";
import type { PersonComments } from "@/types/person-comments";

export function usePersonGuides(): ReadonlyMap<number, PersonGuideWithReason> {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const cards: IssueCard[] = boardQuery.data === undefined ? [] : makeIssueCards(boardQuery.data);
  const cardsWithUnknownReason: IssueCard[] = getCardsNeedingComments(cards);
  const commentQueries: UseQueryResult<PersonComments, Error>[] = useQueries({
    queries: cardsWithUnknownReason.map((card: IssueCard): ReturnType<typeof personCommentsOptions> => personCommentsOptions(card.issue.number, card.pullRequest?.number ?? null, `${card.issue.updated_at} ${card.pullRequest?.updated_at ?? ""}`)),
  });
  return makePersonGuides(cards, cardsWithUnknownReason, commentQueries.map((query: UseQueryResult<PersonComments, Error>): PersonComments | undefined => query.data));
}
