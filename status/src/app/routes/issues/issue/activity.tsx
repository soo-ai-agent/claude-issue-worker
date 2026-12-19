import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { CommentList } from "@/features/dashboard/components/comment-list";
import {
  commentsOfIssueAndPullRequest, isActivityComment, isStopComment, withoutFenceLines,
} from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment } from "@/types/github";

function isActivityOrStopComment(comment: Comment): boolean {
  return isActivityComment(comment) || isStopComment(comment);
}

export function IssueActivityRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const comments: Comment[] = commentsOfIssueAndPullRequest(detail)
    .filter(isActivityOrStopComment)
    .map((comment: Comment) => ({ ...comment, body: withoutFenceLines(comment.body) }));
  return <CommentList comments={comments.toReversed()} emptyText="아직 활동이 없어요." />;
}
