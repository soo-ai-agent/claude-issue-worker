import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import type { Comment } from "@/types/github";
import { clockText, dayText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/comment-list.module.css";

const HEADING_MARK: RegExp = /^#+\s+/;

/** 코멘트 첫 줄을 제목으로, 나머지를 마크다운 본문으로 나눕니다. 제목의 # 은 뺍니다. */
function splitBody(body: string): { headline: string; rest: string } {
  const lines: string[] = body.trim().split("\n");
  const headline: string = (lines[0] ?? "").replace(HEADING_MARK, "");
  return { headline, rest: lines.slice(1).join("\n").trim() };
}

function CommentItem({ comment }: { comment: Comment }): JSX.Element {
  const { headline, rest } = splitBody(comment.body);
  return (
    <article className={styles.comment}>
      <a className={styles.when} href={comment.html_url}>
        {dayText(comment.created_at)} {clockText(comment.created_at)}
      </a>
      <p className={styles.headline}>{headline}</p>
      {rest === "" ? null : <div className={styles.body}><MarkdownView text={rest} /></div>}
    </article>
  );
}

export function CommentList({ comments, emptyText }: { comments: readonly Comment[]; emptyText: string }): JSX.Element {
  if (comments.length === 0) {
    return <p className={styles.empty}>{emptyText}</p>;
  }
  return (
    <>
      {comments.map((comment: Comment) => <CommentItem key={comment.html_url} comment={comment} />)}
    </>
  );
}
