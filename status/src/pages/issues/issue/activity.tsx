import type { JSX } from "react";
import { useOutletContext } from "react-router";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import styles from "@/features/dashboard/components/issue/issue-activity.module.css";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
import type { IssueDetail } from "@/types/issue-detail";
import { isActivityComment, isStopComment } from "@/utils/comment-kind";

// 예: "📡 일꾼 활동이에요." 에서 "일꾼"
const ACTIVITY_ROLE: RegExp = /^📡\s*(\S+)\s*활동/;

export function IssueActivityRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const isClosed: boolean = detail.issue.state === "closed";
  const comments: Comment[] = mergeAllComments(detail).filter(isActivityOrStopComment);
  const newestFirst: Comment[] = comments.toReversed();
  return (
    <Section card={false} divided title="활동 기록" description="역할이 일하면서 남긴 기록과 멈춘 까닭을 최근 것부터 보여요.">
      {newestFirst.length === 0 ? (
        <EmptyState title="남은 활동 기록이 없어요." description={isClosed ? "Claude 가 일하기 전에 닫혔거나 기록이 지워졌어요." : "Claude 가 일을 시작하면 기록이 쌓여요."} />
      ) : (
        <></>
      )}
      <div className={styles.list}>
        {newestFirst.map(
          (comment: Comment): JSX.Element =>
            isActivityComment(comment) ? (
              <LiveActivity key={comment.html_url} comment={comment} run={null} label={getActivityLabel(comment)} />
            ) : (
              <CommentCard key={comment.html_url} comment={comment} />
            ),
        )}
      </div>
    </Section>
  );
}

function isActivityOrStopComment(comment: Comment): boolean {
  return isActivityComment(comment) || isStopComment(comment);
}

function getActivityLabel(comment: Comment): string {
  const match: RegExpExecArray | null = ACTIVITY_ROLE.exec(comment.body);
  return match === null ? "활동" : `${match[1]} 활동`;
}
