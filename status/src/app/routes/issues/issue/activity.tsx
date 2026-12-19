import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { CommentCard } from "@/features/dashboard/components/comment-list";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { commentsOfIssueAndPullRequest, isActivityComment, isStopComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment } from "@/types/github";
import styles from "@styles/app/routes/issues/issue/activity.module.css";

// 엔진의 활동 코멘트 첫 줄: "📡 일꾼 활동이에요. ..."
const ROLE_OF_ACTIVITY: RegExp = /^📡\s*(\S+)\s*활동/;

function isActivityOrStopComment(comment: Comment): boolean {
  return isActivityComment(comment) || isStopComment(comment);
}

/** 활동 코멘트 첫 줄에서 누구의 활동인지 읽어 "일꾼 활동" 처럼 돌려줍니다. */
function labelOfActivity(comment: Comment): string {
  const match: RegExpExecArray | null = ROLE_OF_ACTIVITY.exec(comment.body);
  return match === null ? "활동" : `${match[1]} 활동`;
}

export function IssueActivityRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const comments: Comment[] = commentsOfIssueAndPullRequest(detail).filter(isActivityOrStopComment).toReversed();
  const isClosed: boolean = detail.issue.state === "closed";
  return (
    <Section
      card={false}
      divided
      title="활동 기록"
      description="일꾼, 테스터, 리뷰어가 실행한 명령과 한 말을 최근 것부터 보여 줘요. 멈춤 알림도 함께 나와요."
    >
      {comments.length === 0
        ? (
          <EmptyState
            title="남은 활동 기록이 없어요."
            description={isClosed
              ? "Claude 가 일하기 전에 닫혔거나 기록이 지워졌어요."
              : "Claude 가 이 이슈를 맡아 일을 시작하면 여기에 기록이 쌓여요."}
          />
        )
        : null}
      <div className={styles.list}>
        {comments.map((comment: Comment) => isActivityComment(comment)
          ? <LiveActivity key={comment.html_url} comment={comment} run={null} label={labelOfActivity(comment)} />
          : <CommentCard key={comment.html_url} comment={comment} />)}
      </div>
    </Section>
  );
}
