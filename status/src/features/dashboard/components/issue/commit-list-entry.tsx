import { type JSX, type RefObject, useEffect, useRef } from "react";
import { Link } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import type { CommitEntryView } from "@/features/dashboard/types/commit-entry-view";
import styles from "@/features/dashboard/components/issue/issue-commits.module.css";

export interface CommitListEntryProps {
  readonly issueNumber: number;
  readonly entry: CommitEntryView;
  readonly isCurrent: boolean;
  readonly listRef: RefObject<HTMLElement | null>;
}

export function CommitListEntry({ issueNumber, entry, isCurrent, listRef }: CommitListEntryProps): JSX.Element {
  const linkRef: RefObject<HTMLAnchorElement | null> = useRef<HTMLAnchorElement>(null);

  // scrollIntoView 는 목록뿐 아니라 창까지 밀어서 쓰지 않는다
  useEffect((): void => {
    const list: HTMLElement | null = listRef.current;
    const link: HTMLAnchorElement | null = linkRef.current;
    if (!isCurrent || list === null || link === null) {
      return;
    }
    const linkBox: DOMRect = link.getBoundingClientRect();
    const listBox: DOMRect = list.getBoundingClientRect();
    const hiddenAbove: number = Math.min(0, linkBox.top - listBox.top);
    const hiddenBelow: number = Math.max(0, linkBox.bottom - listBox.bottom);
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
        <span className={styles.order} aria-label={`${entry.order}번째 커밋`}>{entry.order}</span>
        <span className={styles.subject}>{entry.subject}</span>
        {entry.taskNumberText === null ? null : <span className={styles.task}>할 일 <span className="data">{entry.taskNumberText}</span></span>}
        {entry.isBig ? <span className={styles.big}>변경이 커요</span> : null}
      </Link>
    </li>
  );
}
