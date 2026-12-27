import { type RefObject, useEffect, useRef } from "react";
import { Link } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import type { CommitEntryView } from "@/features/dashboard/types/commit-entry-view";
import styles from "@/features/dashboard/components/issue/issue-commits.module.css";

export interface CommitListEntryProps {
  issueNumber: number;
  entry: CommitEntryView;
  isCurrent: boolean;
  listRef: RefObject<HTMLElement | null>;
}

export function CommitListEntry({ issueNumber, entry, isCurrent, listRef }: CommitListEntryProps) {
  const linkRef = useRef<HTMLAnchorElement>(null);

  // scrollIntoView 는 목록뿐 아니라 창까지 밀어서 쓰지 않는다
  useEffect(() => {
    const list = listRef.current;
    const link = linkRef.current;
    if (!isCurrent || list === null || link === null) {
      return;
    }
    const linkBox = link.getBoundingClientRect();
    const listBox = list.getBoundingClientRect();
    const hiddenAbove = Math.min(0, linkBox.top - listBox.top);
    const hiddenBelow = Math.max(0, linkBox.bottom - listBox.bottom);
    list.scrollTop += hiddenAbove + hiddenBelow;
  }, [isCurrent, listRef]);

  return (
    <li>
      <Link
        ref={linkRef}
        className={styles.entry}
        to={getIssuePath(issueNumber, `commits/${entry.commit.sha}`)}
        aria-current={isCurrent ? "page" : undefined}
      >
        <span className={styles.order} aria-label={`${entry.order}번째 커밋`}>
          {entry.order}
        </span>
        <span className={styles.subject}>{entry.subject}</span>
        {entry.taskNumberText === null ? null : (
          <span className={styles.task}>
            할 일 <span className="data">{entry.taskNumberText}</span>
          </span>
        )}
        {entry.isBig ? <span className={styles.big}>변경이 커요</span> : null}
      </Link>
    </li>
  );
}
