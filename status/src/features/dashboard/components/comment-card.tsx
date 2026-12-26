import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { type CommentParts, splitCommentBody } from "@/features/dashboard/utils/comment-title";
import type { Comment } from "@/types/github/comment";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "@/features/dashboard/components/comment-list.module.css";

export function CommentCard({ comment }: { readonly comment: Comment }): JSX.Element {
  const parts: CommentParts = splitCommentBody(comment.body);
  return (
    <article className={styles.comment}>
      <header className={styles.header}>
        <div className={styles.headline}><MarkdownView text={parts.headline} inline /></div>
        <a className={styles.when} href={comment.html_url} title={`${getFullTimeText(comment.created_at)} · GitHub 에서 보기`}>
          <time dateTime={comment.created_at}>{getShortTimeText(comment.created_at)}</time>
        </a>
      </header>
      {parts.rest === "" ? null : <div className={styles.body}><MarkdownView text={parts.rest} /></div>}
    </article>
  );
}
