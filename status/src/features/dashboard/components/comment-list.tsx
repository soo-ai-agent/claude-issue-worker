import type { JSX } from "react";

import type { Comment } from "@/types/github";
import { clockText, dayText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/comment-list.module.css";

function CommentItem({ comment }: { comment: Comment }): JSX.Element {
  return (
    <article className={styles.comment}>
      <a className={styles.when} href={comment.html_url}>
        {dayText(comment.created_at)} {clockText(comment.created_at)}
      </a>
      <pre className={styles.body}>{comment.body}</pre>
    </article>
  );
}

export function CommentList({ comments, emptyText }: { comments: readonly Comment[]; emptyText: string }): JSX.Element {
  if (comments.length === 0) {
    return <p>{emptyText}</p>;
  }
  return (
    <>
      {comments.map((comment: Comment) => <CommentItem key={comment.html_url} comment={comment} />)}
    </>
  );
}
