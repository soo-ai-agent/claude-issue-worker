import type { JSX, ReactNode } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { commentTitle } from "@/features/dashboard/utils/comment-title";
import type { Comment } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/comment-list.module.css";

interface CommentListProps {
  readonly comments: readonly Comment[];
  // 코멘트가 없을 때 보일 한 문장
  readonly emptyTitle: string;
  // 왜 없는지, 언제 생기는지. 이슈가 닫혔으면 앞일을 약속하지 않는다
  readonly emptyDescription?: ReactNode;
  // 구획 안의 작은 빈 자리면 왼쪽 맞춤으로 줄인다
  readonly compactEmpty?: boolean;
}

/** 코멘트 첫 줄을 제목으로, 나머지를 마크다운 본문으로 나눕니다. */
function splitBody(body: string): { headline: string; rest: string } {
  const lines: string[] = body.trim().split("\n");
  return { headline: commentTitle(lines[0] ?? ""), rest: lines.slice(1).join("\n").trim() };
}

/** 코멘트 하나를 카드로 그립니다. 첫 줄은 굵은 제목, 나머지는 마크다운 본문이에요. */
export function CommentCard({ comment }: { comment: Comment }): JSX.Element {
  const { headline, rest } = splitBody(comment.body);
  return (
    <article className={styles.comment}>
      <header className={styles.header}>
        <div className={styles.headline}><MarkdownView text={headline} inline /></div>
        <a className={styles.when} href={comment.html_url} title={`${fullTimeText(comment.created_at)} · GitHub 에서 보기`}>
          <time dateTime={comment.created_at}>{shortTimeText(comment.created_at)}</time>
        </a>
      </header>
      {rest === "" ? null : <div className={styles.body}><MarkdownView text={rest} /></div>}
    </article>
  );
}

export function CommentList({ comments, emptyTitle, emptyDescription, compactEmpty }: CommentListProps): JSX.Element {
  if (comments.length === 0) {
    return <EmptyState compact={compactEmpty} title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <div className={styles.list}>
      {comments.map((comment: Comment) => <CommentCard key={comment.html_url} comment={comment} />)}
    </div>
  );
}
