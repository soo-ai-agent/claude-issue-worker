import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { type CommentParts, splitCommentBody } from "@/features/dashboard/utils/comment-title";
import type { Comment } from "@/types/github/comment";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@/features/dashboard/components/comment-list.module.css";

/** 코멘트 하나를 카드로 그립니다. 첫 줄은 굵은 제목, 나머지는 마크다운 본문이에요. */
export function CommentCard({ comment }: { readonly comment: Comment }): JSX.Element {
  const parts: CommentParts = splitCommentBody(comment.body);
  return (
    <article className={styles.comment}>
      <header className={styles.header}>
        <div className={styles.headline}><MarkdownView text={parts.headline} inline /></div>
        <a className={styles.when} href={comment.html_url} title={`${fullTimeText(comment.created_at)} · GitHub 에서 보기`}>
          <time dateTime={comment.created_at}>{shortTimeText(comment.created_at)}</time>
        </a>
      </header>
      {parts.rest === "" ? null : <div className={styles.body}><MarkdownView text={parts.rest} /></div>}
    </article>
  );
}
