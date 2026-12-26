import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { commentsOfIssueAndPullRequest, isActivityComment, isStopComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 탭은 다 읽은 뒤에만 그려진다
export type IssueActivityView =
  | { readonly status: "pending" }
  // 활동 코멘트와 멈춤 알림. 최근 것부터
  | { readonly status: "success"; readonly isClosed: boolean; readonly comments: readonly Comment[] };

function isActivityOrStopComment(comment: Comment): boolean {
  return isActivityComment(comment) || isStopComment(comment);
}

export function useIssueActivity(issueNumber: number): IssueActivityView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    comments: commentsOfIssueAndPullRequest(detailQuery.data).filter(isActivityOrStopComment).toReversed(),
  };
}
