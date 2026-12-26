import { type JSX, type ReactNode, type RefObject, type SyntheticEvent, useRef, useState } from "react";

import { CommitListGroup } from "@/features/dashboard/components/issue/commit-list-group";
import { type CommitListView, useCommitList } from "@/features/dashboard/hooks/use-commit-list";
import type { CommitGroupView } from "@/features/dashboard/types/commit-group-view";
import styles from "@/features/dashboard/components/issue/issue-commits.module.css";

// issue-commits.module.css 의 미디어쿼리와 같은 폭이어야 한다
const TWO_COLUMN_QUERY: string = "(min-width: 1181px)";

export interface CommitListProps {
  readonly issueNumber: number;
  readonly currentSha: string | null;
  readonly children: ReactNode;
}

export function CommitList({ issueNumber, currentSha, children }: CommitListProps): JSX.Element {
  const view: CommitListView = useCommitList(issueNumber, currentSha);
  const listRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const [isListOpen, setIsListOpen] = useState<boolean>((): boolean => window.matchMedia(TWO_COLUMN_QUERY).matches);

  function changeListOpen(event: SyntheticEvent<HTMLDetailsElement>): void {
    setIsListOpen(event.currentTarget.open);
  }

  if (view.status === "pending") {
    return <></>;
  }
  return (
    <div className={styles.layout}>
      <nav ref={listRef} className={styles.list} aria-labelledby="commit-list-title">
        <details open={isListOpen} onToggle={changeListOpen}>
          <summary>
            <h3 id="commit-list-title">커밋 <span className="data">{view.commitCount}</span>개</h3>
            {view.currentOrder === 0 ? null : <span className={styles.now}>지금 <span className="data">{view.currentOrder}</span>번째</span>}
          </summary>
          <p className={styles.hint}>번호는 커밋한 순서예요.</p>
          {view.groups.map((group: CommitGroupView): JSX.Element => (
            <CommitListGroup key={group.label} issueNumber={issueNumber} group={group} currentSha={currentSha} listRef={listRef} />
          ))}
        </details>
      </nav>
      <div className={styles.page}>{children}</div>
    </div>
  );
}
