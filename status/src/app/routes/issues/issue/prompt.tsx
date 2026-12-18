import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { CommentList } from "@/features/dashboard/components/comment-list";
import { commentsOfIssueAndPullRequest, isPromptComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";

export function IssuePromptRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  return <CommentList comments={commentsOfIssueAndPullRequest(detail).filter(isPromptComment)} emptyText="아직 프롬프트가 없어요." />;
}
