import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { CommentList } from "@/features/dashboard/components/comment-list";
import { DetailSection } from "@/features/dashboard/components/detail-section";
import { commentsOfIssueAndPullRequest, isPromptComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";

export function IssuePromptRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  return (
    <DetailSection
      title="프롬프트"
      description="일꾼·테스터·리뷰어에게 실제로 건넨 지시문이에요. 펼쳐서 전체를 볼 수 있어요."
    >
      <CommentList
        comments={commentsOfIssueAndPullRequest(detail).filter(isPromptComment)}
        emptyText="아직 프롬프트가 없어요."
        emptyNext="역할이 실행될 때마다 그 역할에 건넨 지시문이 여기에 남아요."
      />
    </DetailSection>
  );
}
