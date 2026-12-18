import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { CommentList } from "@/features/dashboard/components/comment-list";
import { isReviewComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";

export function IssueReviewRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  return <CommentList comments={detail.pullRequestComments.filter(isReviewComment)} emptyText="아직 리뷰 결과가 없어요." />;
}
