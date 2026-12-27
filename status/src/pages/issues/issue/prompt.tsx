// 이슈의 「지시문」 탭. 엔진이 역할마다 실제로 건넨 지시문을 보여 준다
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import { issueDetailOptions } from "@/lib/github/issue";
import { isPromptComment } from "@/utils/comment-kind";

export function IssuePromptRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const isClosed = detail.issue.state === "closed";
  return (
    <Section
      card={false}
      divided
      title="지시문"
      hideTitle
      description="일꾼, 테스터, 리뷰어에게 실제로 건넨 지시문이에요."
    >
      <CommentList
        comments={mergeAllComments(detail).filter(isPromptComment)}
        emptyTitle={isClosed ? "남은 지시문이 없어요." : "아직 지시문이 없어요."}
        emptyDescription={
          isClosed
            ? "Claude 가 일하기 전에 닫혔거나, 지시문을 남기기 전의 이슈예요."
            : "역할이 실행될 때마다 여기에 남아요."
        }
      />
    </Section>
  );
}
