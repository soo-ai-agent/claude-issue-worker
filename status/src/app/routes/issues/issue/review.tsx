import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { CommentList } from "@/features/dashboard/components/comment-list";
import { DetailSection } from "@/features/dashboard/components/detail-section";
import { isReviewComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";

export function IssueReviewRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  return (
    <DetailSection
      title="코드 리뷰"
      description="리뷰어가 PR 을 읽고 남긴 지적이에요. 수정이 필요하면 일꾼이 고친 뒤 다시 리뷰해요."
    >
      <CommentList
        comments={detail.pullRequestComments.filter(isReviewComment)}
        emptyText="아직 리뷰 결과가 없어요."
        emptyNext="테스트를 통과하면 리뷰어가 PR 을 읽고 결과를 남겨요."
      />
    </DetailSection>
  );
}
