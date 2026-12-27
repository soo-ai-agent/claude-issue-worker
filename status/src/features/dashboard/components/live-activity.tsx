import { type UIEvent, useLayoutEffect, useRef } from "react";

import { useLiveActivity } from "@/features/dashboard/hooks/use-live-activity";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./live-activity.module.css";

const NEAR_BOTTOM_PX = 24;

export interface LiveActivityProps {
  comment: Comment | null;
  run: WorkflowRun | null;
  label?: string;
}

export function LiveActivity({ comment, run, label = "활동" }: LiveActivityProps) {
  const isRunning = run !== null;
  const view = useLiveActivity(comment, run);
  const logRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);

  useLayoutEffect(() => {
    const log = logRef.current;
    if (log !== null && isAtBottomRef.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [view.latestComment?.updated_at]);

  if (view.latestComment === null && !isRunning) {
    return null;
  }

  function saveIsAtBottom(event: UIEvent<HTMLDivElement>) {
    isAtBottomRef.current =
      event.currentTarget.scrollHeight -
        event.currentTarget.scrollTop -
        event.currentTarget.clientHeight <
      NEAR_BOTTOM_PX;
  }

  return (
    <section className={styles.activity} aria-label={isRunning ? `실시간 ${label}` : label}>
      <h4 className={styles.title}>
        {isRunning ? (
          <span className={styles.live}>
            <span className={styles.dot} aria-hidden="true" />
            실시간
          </span>
        ) : (
          <span className={styles.ended}>끝남</span>
        )}
        {label}
        {view.latestComment === null ? (
          <span className={styles.when}>첫 기록을 기다리는 중</span>
        ) : (
          <a
            className={styles.when}
            href={view.latestComment.html_url}
            title={`${getFullTimeText(view.latestComment.updated_at)} · GitHub 에서 보기`}
          >
            {isRunning
              ? `${view.secondsAgo}초 전 바뀜`
              : getShortTimeText(view.latestComment.updated_at)}
          </a>
        )}
      </h4>
      <div
        ref={logRef}
        className={styles.log}
        role="log"
        aria-label={`${label} 기록`}
        tabIndex={0}
        onScroll={saveIsAtBottom}
      >
        {view.lines.length === 0 ? (
          <div className={styles.muted}>
            {isRunning ? "막 시작했어요. 곧 한 일이 나와요." : "남은 기록이 없어요."}
          </div>
        ) : (
          view.lines.map((line) => (
            <div
              key={line.lineNumber}
              className={styles.line}
              data-kind={line.kind ?? undefined}
              title={line.text}
            >
              {line.text}
            </div>
          ))
        )}
      </div>
      {view.liveLogUrl === null ? null : (
        <p className={styles.footer}>
          10초쯤 늦게 보여요.{" "}
          <a href={view.liveLogUrl} target="_blank" rel="noopener noreferrer">
            실시간 로그 보기(새 탭)
          </a>
        </p>
      )}
    </section>
  );
}
