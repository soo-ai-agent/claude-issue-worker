import type { ReactNode, JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import styles from "./comment-list.module.css";
import type { Comment } from "@/types/github";

interface CommentListProps {
  comments: Comment[];
  emptyTitle: string;
  emptyDescription?: ReactNode;
  isEmptyCompact?: boolean;
}

export function CommentList({ comments, emptyTitle, emptyDescription, isEmptyCompact }: CommentListProps): JSX.Element {
  if (comments.length === 0) {
    return <EmptyState compact={isEmptyCompact} title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <div className={styles.list}>
      {comments.map(
        (comment: Comment): JSX.Element => (
          <CommentCard key={comment.html_url} comment={comment} />
        ),
      )}
    </div>
  );
}
