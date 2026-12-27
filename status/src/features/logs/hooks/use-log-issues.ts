import { boardOptions } from "@/lib/github/board";
import { useQuery } from "@tanstack/react-query";
import { makeIssueFinder } from "@/features/logs/utils/base-issue";
import type { IssueOfPull } from "@/features/logs/types";

export interface LogIssues {
  findIssueOfPull: IssueOfPull;
  findIssueTitle: (issueNumber: number) => string | null;
}

export function useLogIssues(): LogIssues {
  const boardQuery = useQuery(boardOptions());

  function findIssueTitle(issueNumber: number): string | null {
    return boardQuery.data?.issues.find((issue) => issue.number === issueNumber)?.title ?? null;
  }

  return { findIssueOfPull: makeIssueFinder(boardQuery.data?.pullRequests ?? []), findIssueTitle };
}
