import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import { type ChangeIssue, useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import type { IssueRowView } from "@/features/dashboard/types/issue-row-view";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { issueRowOf } from "@/features/dashboard/utils/issue-row";
import type { PersonGuideOfDetail } from "@/features/dashboard/utils/person";
import { createCards, pullRequestsWithoutCard } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";
import type { Issue } from "@/types/github/issue";
import type { PullRequest } from "@/types/github/pull-request";

export type IssueListView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly isRefetchError: boolean;
    readonly rows: readonly IssueRowView[];
    // 이슈에 묶인 PR 은 목록의 PR 칸에 있다. 묶이지 않은 것만 따로 보여서 같은 PR 이 두 번 나오지 않는다
    readonly loosePullRequests: readonly PullRequest[];
    readonly isClosing: boolean;
    readonly closeError: Error | null;
    // 이슈를 닫는다. 요청이 끝나면(성공이든 실패든) onSettled 를 부른다
    readonly closeIssue: (issueNumber: number, onSettled: () => void) => void;
  };

/** 이슈 목록 화면이 그릴 값입니다. */
export function useIssueList(): IssueListView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const persons: ReadonlyMap<number, PersonGuideOfDetail> = usePersonGuides();
  const changeIssue: ChangeIssue = useChangeIssue();
  const closing: UseMutationResult<Issue, Error, number> = changeIssue.close;

  function closeIssue(issueNumber: number, onSettled: () => void): void {
    closing.mutate(issueNumber, { onSettled: onSettled });
  }

  if (boardQuery.isPending) {
    return { status: "pending" };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  const cards: IssueCard[] = createCards(boardQuery.data);
  return {
    status: "success",
    isRefetchError: boardQuery.isRefetchError,
    rows: cards.map((card: IssueCard): IssueRowView => issueRowOf(card, persons.get(card.issue.number)?.guide ?? null)),
    loosePullRequests: pullRequestsWithoutCard(boardQuery.data.pullRequests, cards),
    isClosing: closing.isPending,
    closeError: closing.error,
    closeIssue: closeIssue,
  };
}
