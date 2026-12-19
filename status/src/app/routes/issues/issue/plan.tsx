import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { isPlanComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment } from "@/types/github";

const SPEC_START: string = "📋";

// 계획과 함께, 의도와 다르면 알려 달라는 에이전트의 명세도 보인다
function isPlanOrSpecComment(comment: Comment): boolean {
  return isPlanComment(comment) || comment.body.startsWith(SPEC_START);
}

export function IssuePlanRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const isClosed: boolean = detail.issue.state === "closed";
  return (
    <>
      <Section
        card={false}
        divided
        title="작업 계획"
        description={isClosed
          ? "Claude 가 일을 시작하기 전에 세운 계획이에요."
          : "Claude 가 일을 시작하기 전에 세운 계획이에요. 의도와 다르면 아래 코멘트로 알려 주세요."}
      >
        <CommentList
          comments={detail.comments.filter(isPlanOrSpecComment)}
          emptyTitle={isClosed ? "계획 없이 닫힌 이슈예요." : "아직 계획이 없어요."}
          emptyDescription={isClosed ? undefined : "Claude 가 이슈를 맡으면 할 일, 고칠 파일, 확인 방법을 먼저 적어요."}
        />
      </Section>
      <CommentForm issue={detail.issue} />
    </>
  );
}
