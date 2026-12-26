import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { CommentSource, type IssueCommentsView, useIssueComments } from "@/features/dashboard/hooks/use-issue-comments";
import { isPromptComment } from "@/features/dashboard/utils/work-rounds";

/** 이슈의 지시문 탭입니다. 역할에게 실제로 건넨 지시문을 보여 줍니다. */
export function IssuePrompt({ issueNumber }: { readonly issueNumber: number }): JSX.Element {
  const view: IssueCommentsView = useIssueComments(issueNumber, CommentSource.BOTH, isPromptComment);
  if (view.status === "pending") {
    return <></>;
  }
  const isClosed: boolean = view.issue.state === "closed";
  return (
    <Section card={false} divided title="지시문" hideTitle description="일꾼, 테스터, 리뷰어에게 실제로 건넨 지시문이에요.">
      <CommentList
        comments={view.comments}
        emptyTitle={isClosed ? "남은 지시문이 없어요." : "아직 지시문이 없어요."}
        emptyDescription={isClosed
          ? "Claude 가 일하기 전에 닫혔거나, 지시문을 남기기 전의 이슈예요."
          : "역할이 실행될 때마다 여기에 남아요."}
      />
    </Section>
  );
}
