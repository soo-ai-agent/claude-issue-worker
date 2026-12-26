import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/logs/hooks/use-get-board";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import { issueOfPullIn } from "@/features/logs/utils/base-issue";
import type { Board } from "@/types/board";
import type { Issue } from "@/types/github/issue";

export interface LogIssues {
  // PR 번호로 기반 이슈 번호를 찾아요. 보드에 없는(닫힌) PR 은 null
  readonly issueOfPull: IssueOfPull;
  // 보드에 없는 이슈는 null
  readonly titleOf: (issueNumber: number) => string | null;
}

/** 로그를 이슈와 잇는 데 쓰는 보드 값이에요. 보드는 다른 화면과 같은 캐시라 요청이 늘지 않아요. 보드를 아직 못 읽었으면 모두 null 을 돌려줘요. */
export function useLogIssues(): LogIssues {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();

  function titleOf(issueNumber: number): string | null {
    return boardQuery.data?.issues.find((issue: Issue): boolean => issue.number === issueNumber)?.title ?? null;
  }

  return { issueOfPull: issueOfPullIn(boardQuery.data?.pullRequests ?? []), titleOf: titleOf };
}
