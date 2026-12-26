import { type JSX, type ReactNode, type RefObject, type SyntheticEvent, useRef, useState } from "react";

import { CommitListGroup } from "@/features/dashboard/components/issue/commit-list-group";
import { type CommitListView, useCommitList } from "@/features/dashboard/hooks/use-commit-list";
import type { CommitGroupView } from "@/features/dashboard/types/commit-group-view";
import styles from "@/features/dashboard/components/issue/issue-commits.module.css";

// 이 폭부터 목록과 커밋을 두 칸으로 둔다. issue-commits.module.css 의 미디어쿼리와 같은 값이에요
const TWO_COLUMNS: string = "(min-width: 1181px)";

export interface CommitListProps {
  readonly issueNumber: number;
  // 지금 고른 커밋. 주소의 커밋이 이 이슈의 것이 아니면 null
  readonly currentSha: string | null;
  // 오른쪽에 둘 것(고른 커밋 한 개나 안내)
  readonly children: ReactNode;
}

/** 왼쪽에 종류별 커밋 목록, 오른쪽에 고른 커밋 한 개를 둡니다. */
export function CommitList({ issueNumber, currentSha, children }: CommitListProps): JSX.Element {
  const view: CommitListView = useCommitList(issueNumber, currentSha);
  const listRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  // 한 칸으로 쌓이는 좁은 화면에서는 목록을 접어 둬서, 고른 커밋이 첫 화면에 보이게 한다.
  // 창 폭은 브라우저만 안다. 처음 한 번 읽기만 하고 화면을 건드리지 않는다
  const [isListOpen, setIsListOpen] = useState<boolean>((): boolean => window.matchMedia(TWO_COLUMNS).matches);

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
