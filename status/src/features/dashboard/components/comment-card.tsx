// 코멘트 하나. 첫 줄을 제목으로, 나머지를 본문으로 보여 준다
import { MarkdownView } from "@/components/ui/markdown";
import { splitCommentBody } from "@/features/dashboard/utils/comment-title";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "@/features/dashboard/components/comment-list.module.css";
import type { Comment } from "@/types/github";

export function CommentCard({ comment }: { comment: Comment }) {
  const { headline, rest } = splitCommentBody(comment.body);
  return (
    <article className={styles.comment}>
      <header className={styles.header}>
        <div className={styles.headline}>
          <MarkdownView text={headline} inline />
        </div>
        <a
          className={styles.when}
          href={comment.html_url}
          title={`${getFullTimeText(comment.created_at)} · GitHub 에서 보기`}
        >
          <time dateTime={comment.created_at}>{getShortTimeText(comment.created_at)}</time>
        </a>
      </header>
      {rest !== "" && (
        <div className={styles.body}>
          <MarkdownView text={rest} />
        </div>
      )}
    </article>
  );
}
