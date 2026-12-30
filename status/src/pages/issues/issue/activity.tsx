// 이슈의 「활동」 탭. 역할마다 남긴 활동 기록과 멈춘 까닭을 최근 것부터 보여 준다
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import styles from "@/features/dashboard/components/issue/issue-activity.module.css";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import { issueDetailOptions } from "@/lib/github/issue";
import type { Comment } from "@/types/github";
import { isActivityComment, isStopComment } from "@/utils/comment-kind";

// 예: "📡 일꾼 활동이에요." 에서 "일꾼"
const ACTIVITY_ROLE = /^📡\s*(\S+)\s*활동/;

export function IssueActivityRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const isClosed = detail.issue.state === "closed";
  const comments = mergeAllComments(detail).filter(isActivityOrStopComment);
  const newestFirst = comments.toReversed();
  return (
    <Section
      card={false}
      divided
      title="활동 기록"
      description="역할이 일하면서 남긴 기록과 멈춘 까닭을 최근 것부터 보여요."
    >
      {newestFirst.length === 0 && (
        <EmptyState
          title="남은 활동 기록이 없어요."
          description={
            isClosed
              ? "Claude 가 일하기 전에 닫혔거나 기록이 지워졌어요."
              : "Claude 가 일을 시작하면 기록이 쌓여요."
          }
        />
      )}
      <div className={styles.list}>
        {newestFirst.map((comment) =>
          isActivityComment(comment) ? (
            <LiveActivity
              key={comment.html_url}
              comment={comment}
              run={null}
              label={getActivityLabel(comment)}
            />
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
  const match = ACTIVITY_ROLE.exec(comment.body);
  return match === null ? "활동" : `${match[1]} 활동`;
}
