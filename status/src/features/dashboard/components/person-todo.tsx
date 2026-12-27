import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { CommentCard } from "@/features/dashboard/components/comment-card";
import { PersonWhyView } from "@/features/dashboard/components/person-why-view";
import type { PersonGuide } from "@/features/dashboard/utils/person";
import { makePersonLinks } from "@/features/dashboard/utils/person-links";
import type { PersonReason } from "@/features/dashboard/utils/person-why";
import type { Comment } from "@/types/github/comment";
import styles from "./person-todo.module.css";

export interface PersonTodoProps {
  guide: PersonGuide;
  issueNumber: number;
  head: ReactNode;
  reason: PersonReason | null;
  reasonComment?: Comment | null;
  children?: ReactNode;
}

function makeWhyView(
  reason: PersonReason | null,
  reasonComment: Comment | null | undefined,
  issueNumber: number,
) {
  if (reason !== null) {
    return <PersonWhyView reason={reason} issueNumber={issueNumber} />;
  }
  return reasonComment == null ? null : <CommentCard comment={reasonComment} />;
}

export function PersonTodo({
  guide,
  issueNumber,
  head,
  reason,
  reasonComment,
  children,
}: PersonTodoProps) {
  const links = makePersonLinks(guide.actions, issueNumber, reasonComment);
  const why = makeWhyView(reason, reasonComment, issueNumber);
  return (
    <div className={styles.todo}>
      <div className={styles.head}>{head}</div>
      <div className={styles.row}>
        <span className={styles.label}>무슨 일</span>
        <p className={styles.what}>{guide.whatHappened}</p>
      </div>
      {why === null ? null : (
        <div className={styles.row}>
          <span className={styles.label}>왜</span>
          {why}
        </div>
      )}
      <div className={styles.row}>
        <span className={styles.label}>할 일</span>
        <ol className={styles.steps}>
          {guide.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      {links.length === 0 && children == null ? null : (
        <div className={styles.actions}>
          {links.map((link, index) => (
            <Link
              key={link.label}
              className="button"
              data-variant={index === 0 ? "primary" : undefined}
              to={link.path}
              state={link.state ?? undefined}
            >
              {link.label}
            </Link>
          ))}
          {children}
        </div>
      )}
    </div>
  );
}
