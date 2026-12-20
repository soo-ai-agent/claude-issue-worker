import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { isReviewComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";

export function IssueReviewRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const isClosed: boolean = detail.issue.state === "closed";
  return (
    <Section
      card={false}
      divided
      title="코드 리뷰"
      description="리뷰어가 PR 을 읽고 남긴 지적이에요. 고칠 곳이 있으면 일꾼이 고친 뒤 다시 리뷰해요."
    >
      <CommentList
        compactEmpty
        comments={detail.pullRequestComments.filter(isReviewComment)}
        emptyTitle={isClosed ? "리뷰 기록 없이 닫힌 이슈예요." : "아직 리뷰 결과가 없어요."}
        emptyDescription={isClosed
          ? "리뷰 단계에 오기 전에 닫히거나 병합됐어요."
          : "테스트를 통과하면 리뷰어가 PR 을 읽고 결과를 남겨요."}
      />
    </Section>
  );
}
