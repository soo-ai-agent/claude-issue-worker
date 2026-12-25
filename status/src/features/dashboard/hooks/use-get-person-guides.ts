import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { fetchPersonComments, issueQueryKeys } from "@/api/issue";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { type IssueCard, PersonCause } from "@/features/dashboard/types/stage";
import { type PersonGuide, type PersonGuideOfDetail, personGuide, personGuideOfDetail } from "@/features/dashboard/utils/person";
import { createCards } from "@/features/dashboard/utils/stage";
import { commentsOfIssueAndPullRequest } from "@/features/dashboard/utils/work-rounds";
import type { Board, IssueDetail } from "@/types/dashboard";

type PersonComments = Pick<IssueDetail, "comments" | "pullRequestComments">;

// 라벨만으로는 까닭을 모르는 경우. 이 이슈들만 코멘트를 읽는다
const NEEDS_COMMENTS: readonly PersonCause[] = [PersonCause.HALTED, PersonCause.NOT_STARTED];

/**
 * 사람이 할 일이 있는 이슈마다 무슨 일 / 왜 / 할 일을 돌려줍니다. 목록 화면(홈, 「지금」 줄, 사람 확인 필요, 이슈 목록)이 써요.
 * 라벨만으로 까닭을 모르는 이슈에 한해 이슈와 PR 의 코멘트를 읽어 이슈 화면과 같은 말로 좁혀요.
 * 읽는 동안이나 읽지 못했을 때는 라벨만 본 안내를 돌려줘요. 코멘트는 이슈나 PR 이 바뀔 때만 다시 읽어요.
 *
 * @returns 이슈 번호로 찾는 안내. 사람이 할 일이 없는 이슈는 들어 있지 않아요.
 */
export function useGetPersonGuides(): ReadonlyMap<number, PersonGuideOfDetail> {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const cards: IssueCard[] = boardQuery.data === undefined ? [] : createCards(boardQuery.data);
  const guides: Map<number, PersonGuideOfDetail> = new Map();
  const unknown: IssueCard[] = [];
  for (const card of cards) {
    const guide: PersonGuide | null = personGuide(card.state);
    if (guide !== null) {
      guides.set(card.issue.number, { guide: guide, why: null, reason: null });
      if (NEEDS_COMMENTS.includes(guide.cause)) {
        unknown.push(card);
      }
    }
  }
  const commentQueries: UseQueryResult<PersonComments, Error>[] = useQueries({
    queries: unknown.map((card: IssueCard) => ({
      queryKey: issueQueryKeys.personComments(card.issue.number, `${card.issue.updated_at} ${card.pullRequest?.updated_at ?? ""}`),
      queryFn: (): Promise<PersonComments> => fetchPersonComments(card.issue.number, card.pullRequest?.number ?? null),
      staleTime: Infinity,
    })),
  });
  unknown.forEach((card: IssueCard, index: number) => {
    const comments: PersonComments | undefined = commentQueries[index]?.data;
    const narrowed: PersonGuideOfDetail | null = comments === undefined
      ? null
      : personGuideOfDetail(card.state, commentsOfIssueAndPullRequest(comments));
    if (narrowed !== null) {
      guides.set(card.issue.number, narrowed);
    }
  });
  return guides;
}
