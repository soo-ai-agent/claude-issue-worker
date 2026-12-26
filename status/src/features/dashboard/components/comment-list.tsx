import type { JSX, ReactNode } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import type { Comment } from "@/types/github/comment";
import styles from "./comment-list.module.css";

export interface CommentListProps {
  readonly comments: readonly Comment[];
  // 코멘트가 없을 때 보일 한 문장
  readonly emptyTitle: string;
  // 왜 없는지, 언제 생기는지. 이슈가 닫혔으면 앞일을 약속하지 않는다
  readonly emptyDescription?: ReactNode;
  // 구획 안의 작은 빈 자리면 왼쪽 맞춤으로 줄인다
  readonly compactEmpty?: boolean;
}

export function CommentList({ comments, emptyTitle, emptyDescription, compactEmpty }: CommentListProps): JSX.Element {
  if (comments.length === 0) {
    return <EmptyState compact={compactEmpty} title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <div className={styles.list}>
      {comments.map((comment: Comment): JSX.Element => <CommentCard key={comment.html_url} comment={comment} />)}
    </div>
  );
}
