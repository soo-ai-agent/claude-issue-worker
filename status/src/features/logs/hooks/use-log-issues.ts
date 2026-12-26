import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/logs/hooks/use-get-board";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import { issueOfPullIn } from "@/features/logs/utils/base-issue";
import type { Board } from "@/types/board";
import type { Issue } from "@/types/github/issue";

export interface LogIssues {
  readonly issueOfPull: IssueOfPull;
  readonly titleOf: (issueNumber: number) => string | null;
}

export function useLogIssues(): LogIssues {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();

  function titleOf(issueNumber: number): string | null {
    return boardQuery.data?.issues.find((issue: Issue): boolean => issue.number === issueNumber)?.title ?? null;
  }

  return { issueOfPull: issueOfPullIn(boardQuery.data?.pullRequests ?? []), titleOf: titleOf };
}
