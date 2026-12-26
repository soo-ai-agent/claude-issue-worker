import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";

import { CommentCard } from "@/features/dashboard/components/comment-card";
import { PersonWhyView } from "@/features/dashboard/components/person-why-view";
import type { PersonLink } from "@/features/dashboard/types/person-link";
import type { PersonGuide } from "@/features/dashboard/utils/person";
import { makePersonLinks } from "@/features/dashboard/utils/person-links";
import type { PersonReason } from "@/features/dashboard/utils/person-why";
import type { Comment } from "@/types/github/comment";
import styles from "./person-todo.module.css";

export interface PersonTodoProps {
  readonly guide: PersonGuide;
  readonly issueNumber: number;
  readonly head: ReactNode;
  readonly reason: PersonReason | null;
  readonly reasonComment?: Comment | null;
  readonly children?: ReactNode;
}

export function PersonTodo({ guide, issueNumber, head, reason, reasonComment, children }: PersonTodoProps): JSX.Element {
  const links: PersonLink[] = makePersonLinks(guide.actions, issueNumber, reasonComment);
  return (
    <div className={styles.todo}>
      <div className={styles.head}>{head}</div>
      <div className={styles.row}>
        <span className={styles.label}>무슨 일</span>
        <p className={styles.what}>{guide.whatHappened}</p>
      </div>
      {reason === null && reasonComment == null ? null : (
        <div className={styles.row}>
          <span className={styles.label}>왜</span>
          {reason !== null ? <PersonWhyView reason={reason} issueNumber={issueNumber} /> : reasonComment == null ? null : <CommentCard comment={reasonComment} />}
        </div>
      )}
      <div className={styles.row}>
        <span className={styles.label}>할 일</span>
        <ol className={styles.steps}>{guide.steps.map((step: string): JSX.Element => <li key={step}>{step}</li>)}</ol>
      </div>
      {links.length === 0 && children == null ? null : (
        <div className={styles.actions}>
          {links.map((link: PersonLink, index: number): JSX.Element => (
            <Link key={link.label} className="button" data-variant={index === 0 ? "primary" : undefined} to={link.path} state={link.state ?? undefined}>{link.label}</Link>
          ))}
          {children}
        </div>
      )}
    </div>
  );
}
