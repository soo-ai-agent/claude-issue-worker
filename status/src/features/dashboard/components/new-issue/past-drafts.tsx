import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { DRAFTS_PATH } from "@/config/paths";
import { usePastDrafts } from "@/features/dashboard/hooks/use-past-drafts";
import { DRAFT_STATE_TEXT } from "@/features/dashboard/utils/draft-threads";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export interface PastDraftsProps {
  currentThreadId: string;
  onOpenThread: (threadId: string) => void;
}

export function PastDrafts({ currentThreadId, onOpenThread }: PastDraftsProps) {
  const view = usePastDrafts(currentThreadId);
  if (view.error !== null) {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.totalCount === 0) {
    return null;
  }
  return (
    <section className={styles.past} aria-label="이어 할 대화">
      <header className={styles.pastHead}>
        <h4>이어 할 대화</h4>
        <Link to={DRAFTS_PATH}>모두 보기 ({view.totalCount})</Link>
      </header>
      <ul>
        {view.drafts.map((summary) => (
          <li key={summary.id}>
            <Button className={styles.pastOpen} onClick={() => onOpenThread(summary.id)}>
              <strong>{summary.label}</strong>
              <span>
                {DRAFT_STATE_TEXT[summary.state]} ·{" "}
                <span className="data-muted">{summary.turnCount}</span>번 주고받음 ·{" "}
                <time
                  className="data-muted"
                  dateTime={summary.lastAt}
                  title={getFullTimeText(summary.lastAt)}
                >
                  {getShortTimeText(summary.lastAt)}
                </time>
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
