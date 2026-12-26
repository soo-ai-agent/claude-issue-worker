import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { PersonGuideOfDetail } from "@/features/dashboard/utils/person";
import { cardsNeedingComments, personGuidesOf } from "@/features/dashboard/utils/person-guides";
import { createCards } from "@/features/dashboard/utils/stage";
import { personCommentsOptions } from "@/lib/github/issue";
import type { Board } from "@/types/board";
import type { PersonComments } from "@/types/person-comments";

/**
 * 사람이 할 일이 있는 이슈마다 무슨 일 / 왜 / 할 일을 돌려줍니다. 목록 화면(홈, 「지금」 줄, 사람 확인 필요, 이슈 목록)이 함께 써요.
 * 라벨만으로 까닭을 모르는 이슈에 한해 이슈와 PR 의 코멘트를 읽어 이슈 화면과 같은 말로 좁혀요.
 * 읽는 동안이나 읽지 못했을 때는 라벨만 본 안내를 돌려줘요. 코멘트는 이슈나 PR 이 바뀔 때만 다시 읽어요.
 *
 * @returns 이슈 번호로 찾는 안내. 사람이 할 일이 없는 이슈는 들어 있지 않아요.
 */
export function usePersonGuides(): ReadonlyMap<number, PersonGuideOfDetail> {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const cards: IssueCard[] = boardQuery.data === undefined ? [] : createCards(boardQuery.data);
  const unknown: IssueCard[] = cardsNeedingComments(cards);
  // 이슈마다 조회가 하나라 수가 그때그때 다르다. 그래서 useQuery 가 아니라 useQueries 로 함께 보낸다
  const commentQueries: UseQueryResult<PersonComments, Error>[] = useQueries({
    queries: unknown.map((card: IssueCard): ReturnType<typeof personCommentsOptions> => personCommentsOptions(card.issue.number, card.pullRequest?.number ?? null, `${card.issue.updated_at} ${card.pullRequest?.updated_at ?? ""}`)),
  });
  return personGuidesOf(cards, unknown, commentQueries.map((query: UseQueryResult<PersonComments, Error>): PersonComments | undefined => query.data));
}
