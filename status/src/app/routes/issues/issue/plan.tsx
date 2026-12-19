import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { isPlanComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";

export function IssuePlanRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  return (
    <>
      <CommentList comments={detail.comments.filter(isPlanComment)} emptyText="아직 계획이 없어요." />
      <CommentForm issueNumber={detail.issue.number} />
    </>
  );
}
