import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { useQueries, useQuery, type UseQueryResult } from "@tanstack/react-query";

import { getCardsNeedingComments, makePersonGuides } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";
import { personCommentsOptions } from "@/lib/github/issue";
import type { Board } from "@/types/board";
import type { PersonComments } from "@/types/person-comments";

export function usePersonGuides(): Map<number, PersonGuideWithReason> {
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());
  const cards: IssueCard[] = boardQuery.data === undefined ? [] : makeIssueCards(boardQuery.data);
  const cardsToRead: IssueCard[] = getCardsNeedingComments(cards);
  const commentQueries = useQueries({
    queries: cardsToRead.map(({ issue, pullRequest }: IssueCard) => {
      const changedAt: string = `${issue.updated_at} ${pullRequest?.updated_at ?? ""}`;
      return personCommentsOptions(issue.number, pullRequest?.number ?? null, changedAt);
    }),
  });
  const commentsByIssue: Map<number, PersonComments> = new Map<number, PersonComments>();
  for (const [index, card] of cardsToRead.entries()) {
    const comments: PersonComments | undefined = commentQueries[index].data;
    if (comments !== undefined) {
      commentsByIssue.set(card.issue.number, comments);
    }
  }
  return makePersonGuides(cards, commentsByIssue);
}
