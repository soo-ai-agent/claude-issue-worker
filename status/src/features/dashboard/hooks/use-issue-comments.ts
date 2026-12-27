import { issueDetailOptions } from "@/lib/github/issue";
import { useQuery } from "@tanstack/react-query";
import { mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/shared";
import type { Comment, Issue } from "@/types/github";

export enum CommentSource {
  ISSUE = "issue",
  PULL_REQUEST = "pull-request",
  BOTH = "both",
}

export type IssueCommentsView =
  { status: "pending" } | { status: "success"; issue: Issue; comments: Comment[] };

function getCommentsBySource(detail: IssueDetail, source: CommentSource): Comment[] {
  if (source === CommentSource.ISSUE) {
    return detail.comments;
  }
  return source === CommentSource.PULL_REQUEST
    ? detail.pullRequestComments
    : mergeAllComments(detail);
}

export function useIssueComments(
  issueNumber: number,
  source: CommentSource,
  isShown: (comment: Comment) => boolean,
): IssueCommentsView {
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  return {
    status: "success",
    issue: detailQuery.data.issue,
    comments: getCommentsBySource(detailQuery.data, source).filter(isShown),
  };
}
