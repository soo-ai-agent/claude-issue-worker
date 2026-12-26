import type { JSX, RefObject } from "react";

import { CommitListEntry } from "@/features/dashboard/components/issue/commit-list-entry";
import type { CommitEntryView } from "@/features/dashboard/types/commit-entry-view";
import type { CommitGroupView } from "@/features/dashboard/types/commit-group-view";

export interface CommitListGroupProps {
  readonly issueNumber: number;
  readonly group: CommitGroupView;
  readonly currentSha: string | null;
  readonly listRef: RefObject<HTMLElement | null>;
}

/** 종류가 같은 커밋 묶음 하나를 제목과 함께 그립니다. */
export function CommitListGroup({ issueNumber, group, currentSha, listRef }: CommitListGroupProps): JSX.Element {
  return (
    <section>
      <h4>{group.label} <span className="data">{group.entries.length}</span>개</h4>
      <ol>
        {group.entries.map((entry: CommitEntryView): JSX.Element => (
          <CommitListEntry key={entry.commit.sha} issueNumber={issueNumber} entry={entry} isCurrent={entry.commit.sha === currentSha} listRef={listRef} />
        ))}
      </ol>
    </section>
  );
}
