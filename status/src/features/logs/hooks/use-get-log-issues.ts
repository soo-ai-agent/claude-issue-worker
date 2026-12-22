import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { issueOfPullIn } from "@/features/logs/utils/rows";
import type { Board } from "@/types/dashboard";
import type { Issue } from "@/types/github";

export interface LogIssues {
  // PR 번호로 기반 이슈 번호를 찾아요. 보드에 없는(닫힌) PR 은 null
  readonly issueOfPull: (pullNumber: number) => number | null;
  // 보드에 없는 이슈는 null
  readonly titleOf: (issueNumber: number) => string | null;
}

/** 로그를 이슈와 잇는 데 쓰는 보드 값이에요. 보드는 다른 화면과 같은 캐시라 요청이 늘지 않아요. */
export function useGetLogIssues(): LogIssues {
  const board: Board | undefined = useGetBoard().data;
  return {
    issueOfPull: issueOfPullIn(board?.pullRequests ?? []),
    titleOf: (issueNumber: number): string | null =>
      board?.issues.find((issue: Issue) => issue.number === issueNumber)?.title ?? null,
  };
}
