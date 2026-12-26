import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { type IssueActivityView, useIssueActivity } from "@/features/dashboard/hooks/use-issue-activity";
import { isActivityComment } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
import styles from "./issue-activity.module.css";

// 엔진은 활동 코멘트의 첫 줄을 「📡 일꾼 활동이에요.」 모양으로 남긴다
const ACTIVITY_ROLE_PATTERN: RegExp = /^📡\s*(\S+)\s*활동/;

function getActivityLabel(comment: Comment): string {
  const match: RegExpExecArray | null = ACTIVITY_ROLE_PATTERN.exec(comment.body);
  return match === null ? "활동" : `${match[1]} 활동`;
}

export function IssueActivity({ issueNumber }: { readonly issueNumber: number }): JSX.Element {
  const view: IssueActivityView = useIssueActivity(issueNumber);
  if (view.status === "pending") {
    return <></>;
  }
  return (
    <Section card={false} divided title="활동 기록" description="최근 것부터 보여요.">
      {view.comments.length === 0
        ? (
          <EmptyState
            title="남은 활동 기록이 없어요."
            description={view.isClosed
              ? "Claude 가 일하기 전에 닫혔거나 기록이 지워졌어요."
              : "Claude 가 일을 시작하면 기록이 쌓여요."}
          />
        )
        : null}
      <div className={styles.list}>
        {view.comments.map((comment: Comment): JSX.Element => isActivityComment(comment)
          ? <LiveActivity key={comment.html_url} comment={comment} run={null} label={getActivityLabel(comment)} />
          : <CommentCard key={comment.html_url} comment={comment} />)}
      </div>
    </Section>
  );
}
