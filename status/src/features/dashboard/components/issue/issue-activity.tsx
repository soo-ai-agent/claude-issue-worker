import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { type IssueActivityView, useIssueActivity } from "@/features/dashboard/hooks/use-issue-activity";
import { isActivityComment } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
import styles from "./issue-activity.module.css";

// 엔진의 활동 코멘트 첫 줄: "📡 일꾼 활동이에요. ..."
const ROLE_OF_ACTIVITY: RegExp = /^📡\s*(\S+)\s*활동/;

/** 활동 코멘트 첫 줄에서 누구의 활동인지 읽어 "일꾼 활동" 처럼 돌려줍니다. */
function labelOfActivity(comment: Comment): string {
  const match: RegExpExecArray | null = ROLE_OF_ACTIVITY.exec(comment.body);
  return match === null ? "활동" : `${match[1]} 활동`;
}

/** 이슈의 활동 탭입니다. 역할이 남긴 활동 기록과 멈춤 알림을 최근 것부터 보여 줍니다. */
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
          ? <LiveActivity key={comment.html_url} comment={comment} run={null} label={labelOfActivity(comment)} />
          : <CommentCard key={comment.html_url} comment={comment} />)}
      </div>
    </Section>
  );
}
