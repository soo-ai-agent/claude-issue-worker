import { useGetBoard } from "@/features/logs/hooks/use-get-board";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import { makeIssueFinder } from "@/features/logs/utils/base-issue";

export interface LogIssues {
  readonly findIssueOfPull: IssueOfPull;
  readonly findIssueTitle: (issueNumber: number) => string | null;
}

export function useLogIssues(): LogIssues {
  const boardQuery = useGetBoard();

  function findIssueTitle(issueNumber: number): string | null {
    return boardQuery.data?.issues.find((issue) => issue.number === issueNumber)?.title ?? null;
  }

  return { findIssueOfPull: makeIssueFinder(boardQuery.data?.pullRequests ?? []), findIssueTitle: findIssueTitle };
}
