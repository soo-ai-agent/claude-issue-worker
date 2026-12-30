import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { issueDetailOptions } from "@/lib/github/issue";
import { isReviewComment } from "@/utils/comment-kind";

export function IssueReviewRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  if (detail === undefined) {
    return null;
  }
  const isClosed = detail.issue.state === "closed";
  const reviewComments = detail.pullRequestComments.filter(isReviewComment);
  const newestFirst = reviewComments.toReversed();
  return (
    <Section
      card={false}
      divided
      title="코드 리뷰"
      hideTitle
      description="리뷰어가 PR 을 읽고 남긴 결과예요."
    >
      <CommentList
        compactEmpty
        comments={newestFirst}
        emptyTitle={isClosed ? "리뷰 기록 없이 닫힌 이슈예요." : "아직 리뷰 결과가 없어요."}
        emptyDescription={
          isClosed
            ? "리뷰 단계에 오기 전에 닫히거나 병합됐어요."
            : "테스트를 통과하면 리뷰가 시작돼요."
        }
      />
    </Section>
  );
}
