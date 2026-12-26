import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { commentsOfIssueAndPullRequest } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { Issue } from "@/types/github/issue";

/** 어느 코멘트에서 고를지입니다. */
export enum CommentSource {
  // 이슈에 달린 코멘트
  ISSUE = "issue",
  // PR 에 달린 코멘트
  PULL_REQUEST = "pull-request",
  // 이슈와 PR 의 코멘트를 시간 순으로 합친 것
  BOTH = "both",
}

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 탭은 다 읽은 뒤에만 그려진다
export type IssueCommentsView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly issue: Issue; readonly comments: readonly Comment[] };

function commentsOfSource(detail: IssueDetail, source: CommentSource): readonly Comment[] {
  if (source === CommentSource.ISSUE) {
    return detail.comments;
  }
  return source === CommentSource.PULL_REQUEST ? detail.pullRequestComments : commentsOfIssueAndPullRequest(detail);
}

/** 이슈의 코멘트 가운데 한 종류만 골라 돌려줍니다. 계획, 지시문, 리뷰 탭이 써요. */
export function useIssueComments(issueNumber: number, source: CommentSource, isShown: (comment: Comment) => boolean): IssueCommentsView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  return { status: "success", issue: detailQuery.data.issue, comments: commentsOfSource(detailQuery.data, source).filter(isShown) };
}
