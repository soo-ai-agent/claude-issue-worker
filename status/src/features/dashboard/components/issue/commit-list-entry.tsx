import { type JSX, type RefObject, useEffect, useRef } from "react";
import { Link } from "react-router-dom";

import { issuePath } from "@/config/paths";
import type { CommitEntryView } from "@/features/dashboard/types/commit-entry-view";
import styles from "@/features/dashboard/components/issue/issue-commits.module.css";

export interface CommitListEntryProps {
  readonly issueNumber: number;
  readonly entry: CommitEntryView;
  readonly isCurrent: boolean;
  // 이 줄이 든 목록(스크롤되는 칸). 고른 줄이 보이게 이 칸만 민다
  readonly listRef: RefObject<HTMLElement | null>;
}

/** 커밋 목록의 한 줄입니다. 누르면 그 커밋을 엽니다. */
export function CommitListEntry({ issueNumber, entry, isCurrent, listRef }: CommitListEntryProps): JSX.Element {
  const linkRef: RefObject<HTMLAnchorElement | null> = useRef<HTMLAnchorElement>(null);

  // 고른 줄이 목록 안에 보이게 목록만 민다. 스크롤 위치는 React 가 그리지 않는 값이라 ref 로 맞춘다.
  // scrollIntoView 는 창까지 밀어서 쓰지 않는다(쌓인 화면에서 창이 목록으로 끌려간다)
  useEffect((): void => {
    const list: HTMLElement | null = listRef.current;
    const link: HTMLAnchorElement | null = linkRef.current;
    if (!isCurrent || list === null || link === null) {
      return;
    }
    const row: DOMRect = link.getBoundingClientRect();
    const box: DOMRect = list.getBoundingClientRect();
    list.scrollTop += Math.min(0, row.top - box.top) + Math.max(0, row.bottom - box.bottom);
  }, [isCurrent, listRef]);

  return (
    <li>
      <Link
        ref={linkRef}
        className={styles.entry}
        to={issuePath(issueNumber, `commits/${entry.commit.sha}`)}
        aria-current={isCurrent ? "page" : undefined}
      >
        <span className={styles.order} aria-label={`${entry.order}번째 커밋`}>{entry.order}</span>
        <span className={styles.subject}>{entry.subject}</span>
        {entry.task === null ? null : <span className={styles.task}>할 일 <span className="data">{entry.task}</span></span>}
        {entry.isBig ? <span className={styles.big}>변경이 커요</span> : null}
      </Link>
    </li>
  );
}
