import type { JSX, ReactNode } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import type { Comment } from "@/types/github/comment";
import styles from "./comment-list.module.css";

export interface CommentListProps {
  readonly comments: readonly Comment[];
  readonly emptyTitle: string;
  readonly emptyDescription?: ReactNode;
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
