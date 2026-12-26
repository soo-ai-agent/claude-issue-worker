import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";

import { CommentCard } from "@/features/dashboard/components/comment-card";
import { PersonWhyView } from "@/features/dashboard/components/person-why-view";
import type { PersonLink } from "@/features/dashboard/types/person-link";
import type { PersonGuide } from "@/features/dashboard/utils/person";
import { personLinksOf } from "@/features/dashboard/utils/person-links";
import type { PersonWhy } from "@/features/dashboard/utils/person-why";
import type { Comment } from "@/types/github/comment";
import styles from "./person-todo.module.css";

export interface PersonTodoProps {
  readonly guide: PersonGuide;
  readonly issueNumber: number;
  readonly head: ReactNode;
  // 코멘트에서 뽑은 구체적인 까닭. 뽑지 못했으면 null
  readonly reason: PersonWhy | null;
  // 엔진이 남긴 멈춘 이유 원문. 까닭을 뽑지 못했을 때 이슈 화면이 보여 준다. 목록 화면은 넘기지 않고, 「이유 보기」 버튼이 이슈 화면으로 보낸다
  readonly why?: Comment | null;
  // 가는 곳 없이 그 자리에서 하는 동작(테스트와 리뷰 다시 돌리기)
  readonly children?: ReactNode;
}

/**
 * 사람이 확인해야 하는 일 한 건입니다. 무슨 일 / 왜 / 할 일을 늘 이 순서와 이 모양으로 보여 주고, 할 일을 하는 버튼을 바로 아래에 둬요.
 * 문장과 버튼은 utils/person.ts 의 표에서 와요. 이 일을 보여 주는 화면은 모두 이 컴포넌트를 써요.
 */
export function PersonTodo({ guide, issueNumber, head, reason, why, children }: PersonTodoProps): JSX.Element {
  const links: PersonLink[] = personLinksOf(guide.actions, issueNumber, why);
  return (
    <div className={styles.todo}>
      <div className={styles.head}>{head}</div>
      <div className={styles.row}>
        <span className={styles.label}>무슨 일</span>
        <p className={styles.what}>{guide.what}</p>
      </div>
      {reason === null && why == null ? null : (
        <div className={styles.row}>
          <span className={styles.label}>왜</span>
          {reason !== null ? <PersonWhyView reason={reason} issueNumber={issueNumber} /> : why == null ? null : <CommentCard comment={why} />}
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
