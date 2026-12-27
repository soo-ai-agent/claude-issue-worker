import { useQueries, useQuery } from "@tanstack/react-query";

import {
  getCardsNeedingComments,
  makePersonGuides,
} from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";
import { personCommentsOptions } from "@/lib/github/issue";

// 사람이 봐야 하는 이슈마다 무슨 일인지와 할 일을 정한다. 라벨만으로 까닭을 모르면 코멘트를 읽는다
export function usePersonGuides() {
  const boardQuery = useQuery(boardOptions());
  const cards = boardQuery.data === undefined ? [] : makeIssueCards(boardQuery.data);
  const cardsToRead = getCardsNeedingComments(cards);
  const commentQueries = useQueries({
    queries: cardsToRead.map(({ issue, pullRequest }) => {
      // 이슈나 PR 이 바뀌면 이 값도 바뀌어 코멘트를 다시 읽는다
      const changedAt = `${issue.updated_at} ${pullRequest?.updated_at ?? ""}`;
      return personCommentsOptions(issue.number, pullRequest?.number ?? null, changedAt);
    }),
  });
  const comments = commentQueries.map((query) => query.data);
  return makePersonGuides(cards, cardsToRead, comments);
}
