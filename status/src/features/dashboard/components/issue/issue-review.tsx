import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { CommentSource, type IssueCommentsView, useIssueComments } from "@/features/dashboard/hooks/use-issue-comments";
import { isReviewComment } from "@/features/dashboard/utils/work-rounds";

/** 이슈의 리뷰 탭입니다. 리뷰어가 PR 에 남긴 결과를 보여 줍니다. */
export function IssueReview({ issueNumber }: { readonly issueNumber: number }): JSX.Element {
  const view: IssueCommentsView = useIssueComments(issueNumber, CommentSource.PULL_REQUEST, isReviewComment);
  if (view.status === "pending") {
    return <></>;
  }
  const isClosed: boolean = view.issue.state === "closed";
  return (
    <Section card={false} divided title="코드 리뷰" hideTitle description="리뷰어가 PR 을 읽고 남긴 결과예요.">
      <CommentList
        compactEmpty
        comments={view.comments}
        emptyTitle={isClosed ? "리뷰 기록 없이 닫힌 이슈예요." : "아직 리뷰 결과가 없어요."}
        emptyDescription={isClosed
          ? "리뷰 단계에 오기 전에 닫히거나 병합됐어요."
          : "테스트를 통과하면 리뷰가 시작돼요."}
      />
    </Section>
  );
}
