import type { ReactNode } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import styles from "./comment-list.module.css";
import type { Comment } from "@/types/github";

export interface CommentListProps {
  comments: Comment[];
  emptyTitle: string;
  emptyDescription?: ReactNode;
  compactEmpty?: boolean;
}

export function CommentList({
  comments,
  emptyTitle,
  emptyDescription,
  compactEmpty,
}: CommentListProps) {
  if (comments.length === 0) {
    return <EmptyState compact={compactEmpty} title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <div className={styles.list}>
      {comments.map((comment) => (
        <CommentCard key={comment.html_url} comment={comment} />
      ))}
    </div>
  );
}
