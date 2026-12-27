import { issueDetailOptions } from "@/lib/github/issue";
import { useQuery } from "@tanstack/react-query";
import {
  mergeAllComments,
  isActivityComment,
  isStopComment,
} from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github";

export type IssueActivityView =
  { status: "pending" } | { status: "success"; isClosed: boolean; comments: Comment[] };

function isActivityOrStopComment(comment: Comment): boolean {
  return isActivityComment(comment) || isStopComment(comment);
}

export function useIssueActivity(issueNumber: number): IssueActivityView {
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    comments: mergeAllComments(detailQuery.data).filter(isActivityOrStopComment).toReversed(),
  };
}
