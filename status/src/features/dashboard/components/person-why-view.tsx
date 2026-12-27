import { Link } from "react-router-dom";

import { MarkdownView } from "@/components/ui/markdown";
import { getIssuePath } from "@/config/paths";
import type { PersonReason } from "@/features/dashboard/utils/person-why";
import styles from "@/features/dashboard/components/person-todo.module.css";

export function PersonWhyView({
  reason,
  issueNumber,
}: {
  reason: PersonReason;
  issueNumber: number;
}) {
  return (
    <div className={styles.why}>
      {reason.text === null ? null : (
        <p className={styles.whyText}>
          <MarkdownView text={reason.text} inline />
        </p>
      )}
      {reason.items.length === 0 ? null : (
        <>
          <p className={styles.whyTitle}>{reason.itemsTitle}</p>
          <ul className={styles.whyItems}>
            {reason.items.map((item) => (
              <li key={item}>
                <MarkdownView text={item} inline />
              </li>
            ))}
          </ul>
        </>
      )}
      <p className={styles.whyMore}>
        {reason.moreCount === 0 ? null : (
          <>
            그 밖에 <span className="data">{reason.moreCount}</span>개 ·{" "}
          </>
        )}
        {reason.tab === null ? (
          <a href={reason.url}>전체 보기</a>
        ) : (
          <Link to={getIssuePath(issueNumber, reason.tab)}>전체 보기</Link>
        )}
      </p>
    </div>
  );
}
