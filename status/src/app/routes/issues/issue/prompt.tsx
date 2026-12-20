import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { commentsOfIssueAndPullRequest, isPromptComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";

export function IssuePromptRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const isClosed: boolean = detail.issue.state === "closed";
  return (
    <Section
      card={false}
      divided
      title="프롬프트"
      hideTitle
      description="일꾼, 테스터, 리뷰어에게 실제로 건넨 지시문이에요. 펼쳐서 전체를 볼 수 있어요."
    >
      <CommentList
        comments={commentsOfIssueAndPullRequest(detail).filter(isPromptComment)}
        emptyTitle={isClosed ? "남은 프롬프트가 없어요." : "아직 프롬프트가 없어요."}
        emptyDescription={isClosed
          ? "Claude 가 일하기 전에 닫혔거나, 지시문을 남기기 전의 이슈예요."
          : "역할이 실행될 때마다 그 역할에 건넨 지시문이 여기에 남아요."}
      />
    </Section>
  );
}
