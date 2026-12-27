import type { RefObject } from "react";

import { CommitListEntry } from "@/features/dashboard/components/issue/commit-list-entry";
import type { CommitGroupView } from "@/features/dashboard/types/commit-group-view";

export interface CommitListGroupProps {
  issueNumber: number;
  group: CommitGroupView;
  currentSha: string | null;
  listRef: RefObject<HTMLElement | null>;
}

export function CommitListGroup({ issueNumber, group, currentSha, listRef }: CommitListGroupProps) {
  return (
    <section>
      <h4>
        {group.label} <span className="data">{group.entries.length}</span>개
      </h4>
      <ol>
        {group.entries.map((entry) => (
          <CommitListEntry
            key={entry.commit.sha}
            issueNumber={issueNumber}
            entry={entry}
            isCurrent={entry.commit.sha === currentSha}
            listRef={listRef}
          />
        ))}
      </ol>
    </section>
  );
}
