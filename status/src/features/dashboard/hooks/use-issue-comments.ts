import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { commentsOfIssueAndPullRequest } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { Issue } from "@/types/github/issue";

export enum CommentSource {
  ISSUE = "issue",
  PULL_REQUEST = "pull-request",
  BOTH = "both",
}

export type IssueCommentsView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly issue: Issue; readonly comments: readonly Comment[] };

function commentsOfSource(detail: IssueDetail, source: CommentSource): readonly Comment[] {
  if (source === CommentSource.ISSUE) {
    return detail.comments;
  }
  return source === CommentSource.PULL_REQUEST ? detail.pullRequestComments : commentsOfIssueAndPullRequest(detail);
}

export function useIssueComments(issueNumber: number, source: CommentSource, isShown: (comment: Comment) => boolean): IssueCommentsView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  return { status: "success", issue: detailQuery.data.issue, comments: commentsOfSource(detailQuery.data, source).filter(isShown) };
}
