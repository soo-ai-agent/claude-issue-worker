import type { JSX } from "react";
import { useOutletContext } from "react-router";

import { Section } from "@/components/ui/section";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import type { Comment } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import { isPlanComment, isSpecComment } from "@/utils/comment-kind";

export function IssuePlanRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const isClosed: boolean = detail.issue.state === "closed";
  return (
    <>
      <Section card={false} divided title="작업 계획" description={isClosed ? undefined : "의도와 다르면 아래 코멘트로 알려 주세요."}>
        <CommentList
          comments={detail.comments.filter(isPlanOrSpecComment)}
          emptyTitle={isClosed ? "계획 없이 닫힌 이슈예요." : "아직 계획이 없어요."}
          emptyDescription={isClosed ? undefined : "Claude 가 이슈를 맡으면 먼저 계획을 적어요."}
        />
      </Section>
      <CommentForm issue={detail.issue} answerTemplate="" />
    </>
  );
}

function isPlanOrSpecComment(comment: Comment): boolean {
  return isPlanComment(comment) || isSpecComment(comment);
}
