// 이슈의 「리뷰」 탭. 리뷰어가 PR 에 남긴 결과를 보여 준다
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { issueDetailOptions } from "@/lib/github/issue";
import { isReviewComment } from "@/utils/comment-kind";

export function IssueReviewRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const isClosed = detail.issue.state === "closed";
  const reviewComments = detail.pullRequestComments.filter(isReviewComment);
  // 멈춘 까닭은 마지막 결과에 있어서, 그것이 맨 위에 오게 한다
  const newestFirst = reviewComments.toReversed();
  return (
    <Section
      card={false}
      divided
      title="코드 리뷰"
      hideTitle
      description="리뷰어가 PR 을 읽고 남긴 결과예요. 최근 것부터 보여요."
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
