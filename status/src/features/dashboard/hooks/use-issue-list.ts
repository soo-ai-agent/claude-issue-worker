import { boardOptions } from "@/lib/github/board";
import { useQuery } from "@tanstack/react-query";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makeIssueRow } from "@/features/dashboard/utils/issue-row";
import { makeIssueCards, getPullRequestsWithoutCard } from "@/features/dashboard/utils/stage";
import type { IssueRowView } from "@/features/dashboard/types";
import type { PullRequest } from "@/types/github";

export type IssueListView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      isRefetchError: boolean;
      rows: IssueRowView[];
      loosePullRequests: PullRequest[];
      isClosing: boolean;
      closeError: Error | null;
      closeIssue: (issueNumber: number, onSettled: () => void) => void;
    };

export function useIssueList(): IssueListView {
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();
  const changeIssue = useChangeIssue();
  const closing = changeIssue.close;

  function closeIssue(issueNumber: number, onSettled: () => void) {
    closing.mutate(issueNumber, { onSettled });
  }

  if (boardQuery.isPending) {
    return { status: "pending" };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  const cards = makeIssueCards(boardQuery.data);
  return {
    status: "success",
    isRefetchError: boardQuery.isRefetchError,
    rows: cards.map((card) =>
      makeIssueRow(card, personGuides.get(card.issue.number)?.guide ?? null),
    ),
    loosePullRequests: getPullRequestsWithoutCard(boardQuery.data.pullRequests, cards),
    isClosing: closing.isPending,
    closeError: closing.error,
    closeIssue,
  };
}
