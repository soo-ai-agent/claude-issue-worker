import { useQueries, useQuery } from "@tanstack/react-query";

import {
  getCardsNeedingComments,
  makePersonGuides,
} from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";
import { personCommentsOptions } from "@/lib/github/issue";

export function usePersonGuides() {
  const boardQuery = useQuery(boardOptions());
  const cards = boardQuery.data === undefined ? [] : makeIssueCards(boardQuery.data);
  const cardsToRead = getCardsNeedingComments(cards);
  const commentQueries = useQueries({
    queries: cardsToRead.map(({ issue, pullRequest }) => {
      const changedAt = `${issue.updated_at} ${pullRequest?.updated_at ?? ""}`;
      return personCommentsOptions(issue.number, pullRequest?.number ?? null, changedAt);
    }),
  });
  const comments = commentQueries.map((query) => query.data);
  return makePersonGuides(cards, cardsToRead, comments);
}
