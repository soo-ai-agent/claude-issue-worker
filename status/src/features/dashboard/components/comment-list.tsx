import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { EmptyState } from "@/features/dashboard/components/empty-state";
import type { Comment } from "@/types/github";
import { clockText, dayText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/comment-list.module.css";

const HEADING_MARK: RegExp = /^#+\s+/;

interface CommentListProps {
  readonly comments: readonly Comment[];
  // 코멘트가 없을 때 보일 한 문장
  readonly emptyText: string;
  // 코멘트가 언제 생기는지나 다음에 할 일
  readonly emptyNext?: string;
}

/** 코멘트 첫 줄을 제목으로, 나머지를 마크다운 본문으로 나눕니다. 제목의 # 은 뺍니다. */
function splitBody(body: string): { headline: string; rest: string } {
  const lines: string[] = body.trim().split("\n");
  const headline: string = (lines[0] ?? "").replace(HEADING_MARK, "");
  return { headline, rest: lines.slice(1).join("\n").trim() };
}

/** 코멘트 하나를 카드로 그립니다. 첫 줄은 굵은 제목, 나머지는 마크다운 본문이에요. */
export function CommentCard({ comment }: { comment: Comment }): JSX.Element {
  const { headline, rest } = splitBody(comment.body);
  return (
    <article className={styles.comment}>
      <header className={styles.header}>
        <div className={styles.headline}><MarkdownView text={headline} /></div>
        <a className={styles.when} href={comment.html_url} title="GitHub 에서 보기">
          <time dateTime={comment.created_at}>{dayText(comment.created_at)} {clockText(comment.created_at)}</time>
        </a>
      </header>
      {rest === "" ? null : <div className={styles.body}><MarkdownView text={rest} /></div>}
    </article>
  );
}

export function CommentList({ comments, emptyText, emptyNext }: CommentListProps): JSX.Element {
  if (comments.length === 0) {
    return <EmptyState text={emptyText} next={emptyNext} />;
  }
  return (
    <div className={styles.list}>
      {comments.map((comment: Comment) => <CommentCard key={comment.html_url} comment={comment} />)}
    </div>
  );
}
