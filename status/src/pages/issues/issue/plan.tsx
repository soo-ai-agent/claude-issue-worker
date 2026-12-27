// 이슈의 「계획」 탭. 일꾼이 일하기 전에 적은 계획과 코멘트 칸을 보여 준다
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { isPlanComment } from "@/features/dashboard/utils/work-rounds";
import { issueDetailOptions } from "@/lib/github/issue";
import type { Comment } from "@/types/github";

const SPEC_START = "📋";

export function IssuePlanRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const isClosed = detail.issue.state === "closed";
  return (
    <>
      <Section
        card={false}
        divided
        title="작업 계획"
        description={isClosed ? undefined : "의도와 다르면 아래 코멘트로 알려 주세요."}
      >
        <CommentList
          comments={detail.comments.filter(isPlanOrSpecComment)}
          emptyTitle={isClosed ? "계획 없이 닫힌 이슈예요." : "아직 계획이 없어요."}
          emptyDescription={isClosed ? undefined : "Claude 가 이슈를 맡으면 먼저 계획을 적어요."}
        />
      </Section>
      <CommentForm issue={detail.issue} />
    </>
  );
}

function isPlanOrSpecComment(comment: Comment): boolean {
  return isPlanComment(comment) || comment.body.startsWith(SPEC_START);
}
