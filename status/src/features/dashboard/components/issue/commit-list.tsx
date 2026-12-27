import { type ReactNode, type SyntheticEvent, useRef, useState } from "react";

import { CommitListGroup } from "@/features/dashboard/components/issue/commit-list-group";
import { useCommitList } from "@/features/dashboard/hooks/use-commit-list";
import styles from "@/features/dashboard/components/issue/issue-commits.module.css";

// issue-commits.module.css 의 미디어쿼리와 같은 폭이어야 한다
const TWO_COLUMN_QUERY = "(min-width: 1181px)";

export interface CommitListProps {
  issueNumber: number;
  currentSha: string | null;
  children: ReactNode;
}

export function CommitList({ issueNumber, currentSha, children }: CommitListProps) {
  const view = useCommitList(issueNumber, currentSha);
  const listRef = useRef<HTMLElement>(null);
  const [isListOpen, setIsListOpen] = useState<boolean>(
    () => window.matchMedia(TWO_COLUMN_QUERY).matches,
  );

  function changeListOpen(event: SyntheticEvent<HTMLDetailsElement>) {
    setIsListOpen(event.currentTarget.open);
  }

  if (view.status === "pending") {
    return null;
  }
  return (
    <div className={styles.layout}>
      <nav ref={listRef} className={styles.list} aria-labelledby="commit-list-title">
        <details open={isListOpen} onToggle={changeListOpen}>
          <summary>
            <h3 id="commit-list-title">
              커밋 <span className="data">{view.commitCount}</span>개
            </h3>
            {view.currentOrder === 0 ? null : (
              <span className={styles.now}>
                지금 <span className="data">{view.currentOrder}</span>번째
              </span>
            )}
          </summary>
          <p className={styles.hint}>번호는 커밋한 순서예요.</p>
          {view.groups.map((group) => (
            <CommitListGroup
              key={group.label}
              issueNumber={issueNumber}
              group={group}
              currentSha={currentSha}
              listRef={listRef}
            />
          ))}
        </details>
      </nav>
      <div className={styles.page}>{children}</div>
    </div>
  );
}
