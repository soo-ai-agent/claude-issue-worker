import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { CommentSource, type IssueCommentsView, useIssueComments } from "@/features/dashboard/hooks/use-issue-comments";
import { isPlanComment } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";

const SPEC_START: string = "📋";

// 계획과 함께, 의도와 다르면 알려 달라는 에이전트의 명세도 보인다
function isPlanOrSpecComment(comment: Comment): boolean {
  return isPlanComment(comment) || comment.body.startsWith(SPEC_START);
}

/** 이슈의 계획 탭입니다. Claude 가 적은 계획과 명세, 코멘트 칸을 보여 줍니다. */
export function IssuePlan({ issueNumber }: { readonly issueNumber: number }): JSX.Element {
  const view: IssueCommentsView = useIssueComments(issueNumber, CommentSource.ISSUE, isPlanOrSpecComment);
  if (view.status === "pending") {
    return <></>;
  }
  const isClosed: boolean = view.issue.state === "closed";
  return (
    <>
      <Section card={false} divided title="작업 계획" description={isClosed ? undefined : "의도와 다르면 아래 코멘트로 알려 주세요."}>
        <CommentList
          comments={view.comments}
          emptyTitle={isClosed ? "계획 없이 닫힌 이슈예요." : "아직 계획이 없어요."}
          emptyDescription={isClosed ? undefined : "Claude 가 이슈를 맡으면 먼저 계획을 적어요."}
        />
      </Section>
      <CommentForm issue={view.issue} />
    </>
  );
}
