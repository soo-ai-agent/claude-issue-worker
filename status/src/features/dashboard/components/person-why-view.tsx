import type { JSX } from "react";
import { Link } from "react-router-dom";

import { MarkdownView } from "@/components/ui/markdown";
import { issuePath } from "@/config/paths";
import type { PersonWhy } from "@/features/dashboard/utils/person-why";
import styles from "@/features/dashboard/components/person-todo.module.css";

/** 「왜」 칸의 구체적인 까닭입니다. 까닭 한두 문장, 근거 몇 줄, 원문으로 가는 「전체 보기」 순서예요. 값은 GitHub 에서 와서 데이터 색이에요. */
export function PersonWhyView({ reason, issueNumber }: { readonly reason: PersonWhy; readonly issueNumber: number }): JSX.Element {
  return (
    <div className={styles.why}>
      {reason.text === null ? null : <p className={styles.whyText}><MarkdownView text={reason.text} inline /></p>}
      {reason.items.length === 0 ? null : (
        <>
          <p className={styles.whyTitle}>{reason.itemsTitle}</p>
          <ul className={styles.whyItems}>
            {reason.items.map((item: string): JSX.Element => <li key={item}><MarkdownView text={item} inline /></li>)}
          </ul>
        </>
      )}
      <p className={styles.whyMore}>
        {reason.more === 0 ? null : <>그 밖에 <span className="data">{reason.more}</span>개 · </>}
        {reason.tab === null ? <a href={reason.url}>전체 보기</a> : <Link to={issuePath(issueNumber, reason.tab)}>전체 보기</Link>}
      </p>
    </div>
  );
}
