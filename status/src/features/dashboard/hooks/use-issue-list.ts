import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import { type ChangeIssue, useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import type { IssueRowView } from "@/features/dashboard/types/issue-row-view";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { makeIssueRow } from "@/features/dashboard/utils/issue-row";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { makeIssueCards, getPullRequestsWithoutCard } from "@/features/dashboard/utils/stage";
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
    readonly loosePullRequests: readonly PullRequest[];
    readonly isClosing: boolean;
    readonly closeError: Error | null;
    readonly closeIssue: (issueNumber: number, onSettled: () => void) => void;
  };

export function useIssueList(): IssueListView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const personGuides: ReadonlyMap<number, PersonGuideWithReason> = usePersonGuides();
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
  const cards: IssueCard[] = makeIssueCards(boardQuery.data);
  return {
    status: "success",
    isRefetchError: boardQuery.isRefetchError,
    rows: cards.map((card: IssueCard): IssueRowView => makeIssueRow(card, personGuides.get(card.issue.number)?.guide ?? null)),
    loosePullRequests: getPullRequestsWithoutCard(boardQuery.data.pullRequests, cards),
    isClosing: closing.isPending,
    closeError: closing.error,
    closeIssue: closeIssue,
  };
}
