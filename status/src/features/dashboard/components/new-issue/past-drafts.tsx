// 새 대화를 열었을 때 보이는, 아직 이슈로 만들지 않은 지난 대화 몇 개
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { DRAFTS_PATH } from "@/config/paths";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import {
  DRAFT_STATE_TEXT,
  DraftFilter,
  filterDrafts,
  makeDraftSummaries,
} from "@/features/dashboard/utils/draft-threads";
import { workspaceRunsOptions } from "@/lib/github/workspace";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

const RECENT_DRAFT_COUNT = 5;

interface PastDraftsProps {
  currentThreadId: string;
  onOpenThread: (threadId: string) => void;
}

export function PastDrafts({ currentThreadId, onOpenThread }: PastDraftsProps) {
  const threadsQuery = useGetDraftThreads();
  const runsQuery = useQuery(workspaceRunsOptions());
  if (threadsQuery.error !== null) {
    return <QueryErrorNotice error={threadsQuery.error} />;
  }

  const allDrafts = makeDraftSummaries(threadsQuery.data ?? [], runsQuery.data ?? [], Date.now());
  const openDrafts = filterDrafts(allDrafts, DraftFilter.OPEN);
  const pastDrafts = openDrafts.filter((draft) => draft.id !== currentThreadId);
  if (pastDrafts.length === 0) {
    return null;
  }
  return (
    <section className={styles.past} aria-label="이어 할 대화">
      <header className={styles.pastHead}>
        <h4>이어 할 대화</h4>
        <Link to={DRAFTS_PATH}>모두 보기 ({pastDrafts.length})</Link>
      </header>
      <ul>
        {pastDrafts.slice(0, RECENT_DRAFT_COUNT).map((draft) => (
          <li key={draft.id}>
            <Button className={styles.pastOpen} onClick={() => onOpenThread(draft.id)}>
              <strong>{draft.label}</strong>
              <span>
                {DRAFT_STATE_TEXT[draft.state]} ·{" "}
                <span className="data-muted">{draft.turnCount}</span>번 주고받음 ·{" "}
                <time
                  className="data-muted"
                  dateTime={draft.lastAt}
                  title={getFullTimeText(draft.lastAt)}
                >
                  {getShortTimeText(draft.lastAt)}
                </time>
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
