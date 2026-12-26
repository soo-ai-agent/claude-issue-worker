import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/logs/hooks/use-get-board";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import { makeIssueFinder } from "@/features/logs/utils/base-issue";
import type { Board } from "@/types/board";
import type { Issue } from "@/types/github/issue";

export interface LogIssues {
  readonly findIssueOfPull: IssueOfPull;
  readonly findIssueTitle: (issueNumber: number) => string | null;
}

export function useLogIssues(): LogIssues {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();

  function findIssueTitle(issueNumber: number): string | null {
    return boardQuery.data?.issues.find((issue: Issue): boolean => issue.number === issueNumber)?.title ?? null;
  }

  return { findIssueOfPull: makeIssueFinder(boardQuery.data?.pullRequests ?? []), findIssueTitle: findIssueTitle };
}
