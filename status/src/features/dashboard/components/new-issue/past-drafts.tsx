import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { DRAFTS_PATH } from "@/config/paths";
import { type PastDraftsView, usePastDrafts } from "@/features/dashboard/hooks/use-past-drafts";
import { DRAFT_STATE_TEXT, type DraftSummary } from "@/features/dashboard/utils/draft-threads";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export interface PastDraftsProps {
  readonly currentThreadId: string;
  readonly onOpenThread: (threadId: string) => void;
}

/** 다듬던 초안 대화 가운데 최근 것입니다. 지우기와 전체 목록은 초안 대화 탭에 있습니다. */
export function PastDrafts({ currentThreadId, onOpenThread }: PastDraftsProps): JSX.Element {
  const view: PastDraftsView = usePastDrafts(currentThreadId);
  if (view.error !== null) {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.count === 0) {
    return <></>;
  }
  return (
    <section className={styles.past} aria-label="이어 할 대화">
      <header className={styles.pastHead}>
        <h4>이어 할 대화</h4>
        <Link to={DRAFTS_PATH}>모두 보기 ({view.count})</Link>
      </header>
      <ul>
        {view.drafts.map((summary: DraftSummary): JSX.Element => (
          <li key={summary.id}>
            <Button className={styles.pastOpen} onClick={(): void => onOpenThread(summary.id)}>
              <strong>{summary.label}</strong>
              <span>
                {DRAFT_STATE_TEXT[summary.state]} · <span className="data-muted">{summary.turns}</span>번 주고받음 · <time className="data-muted" dateTime={summary.lastAt} title={fullTimeText(summary.lastAt)}>{shortTimeText(summary.lastAt)}</time>
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
