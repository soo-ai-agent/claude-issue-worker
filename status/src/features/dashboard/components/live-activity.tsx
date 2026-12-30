// 역할이 한 일을 한 줄씩 보여 주는 기록 칸. 실행이 도는 동안에는 새 줄이 저절로 늘어난다
import { useQuery } from "@tanstack/react-query";
import { type UIEvent, useEffect, useLayoutEffect, useRef, useState } from "react";

import { getRunUrl } from "@/config/dashboard";
import styles from "@/features/dashboard/components/live-activity.module.css";
import { removeActivityMarkdown } from "@/features/dashboard/utils/activity-line";
import { findActivityMark, getActivityLines } from "@/features/dashboard/utils/work-rounds";
import { commentOptions, jobUrlOptions } from "@/lib/github/issue";
import type { Comment, WorkflowRun } from "@/types/github";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

// 맨 아래에서 이만큼 안에 있으면 맨 아래를 보고 있는 것으로 친다
const NEAR_BOTTOM_PX = 24;
const KIND_BY_FIRST_MARK = { "⚠": "warn", "✅": "done", "❌": "fail", "💬": "say" };

interface LiveActivityProps {
  comment: Comment | null;
  // 지금 도는 실행. 끝난 기록을 볼 때는 null
  run: WorkflowRun | null;
  label?: string;
}

export function LiveActivity({ comment, run, label = "활동" }: LiveActivityProps) {
  const isRunning = run !== null;
  const commentQuery = useQuery(commentOptions(comment?.id, isRunning));
  const jobUrlQuery = useQuery(jobUrlOptions(run?.id ?? null));
  const latestComment = pickNewerComment(comment, commentQuery.data);
  if (latestComment === null && !isRunning) {
    return null;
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
        {latestComment === null ? (
          <span className={styles.when}>첫 기록을 기다리는 중</span>
        ) : (
          <a
            className={styles.when}
            href={latestComment.html_url}
            title={`${getFullTimeText(latestComment.updated_at)} · GitHub 에서 보기`}
          >
            {isRunning ? (
              <SecondsAgo time={latestComment.updated_at} />
            ) : (
              getShortTimeText(latestComment.updated_at)
            )}
          </a>
        )}
      </h4>
      <ActivityLog comment={latestComment} label={label} isRunning={isRunning} />
      {isRunning && (
        <p className={styles.footer}>
          10초쯤 늦게 보여요.{" "}
          <a href={jobUrlQuery.data ?? getRunUrl(run.id)} target="_blank" rel="noopener noreferrer">
            GitHub 에서 실시간 로그 보기(새 탭)
          </a>
        </p>
      )}
    </section>
  );
}

// 화면이 준 코멘트와 방금 다시 읽은 같은 코멘트 가운데 나중에 바뀐 것을 고른다
function pickNewerComment(comment: Comment | null, reloaded: Comment | undefined): Comment | null {
  if (comment === null || reloaded === undefined || reloaded.id !== comment.id) {
    return comment;
  }
  return reloaded.updated_at > comment.updated_at ? reloaded : comment;
}

function SecondsAgo({ time }: { time: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const seconds = Math.round((now - Date.parse(time)) / 1000);
  return `${Math.max(0, seconds)}초 전 바뀜`;
}

interface ActivityLogProps {
  comment: Comment | null;
  label: string;
  isRunning: boolean;
}

function ActivityLog({ comment, label, isRunning }: ActivityLogProps) {
  const logRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);

  // 맨 아래를 보고 있었으면 새 줄이 올 때 따라 내려간다
  useLayoutEffect(() => {
    const log = logRef.current;
    if (log !== null && isAtBottomRef.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [comment?.updated_at]);

  function saveIsAtBottom(event: UIEvent<HTMLDivElement>) {
    const log = event.currentTarget;
    const hiddenBelow = log.scrollHeight - log.scrollTop - log.clientHeight;
    isAtBottomRef.current = hiddenBelow < NEAR_BOTTOM_PX;
  }

  const lines = comment === null ? [] : getActivityLines(comment);
  // 엔진은 마지막 줄들만 남긴다. 처음부터 센 번호를 key 로 써야 화면 낭독기가 새 줄만 읽는다
  const totalCount = comment === null ? 0 : (findActivityMark(comment)?.total ?? lines.length);
  const removedCount = totalCount - lines.length;

  return (
    <div
      ref={logRef}
      className={styles.log}
      role="log"
      aria-label={`${label} 기록`}
      tabIndex={0}
      onScroll={saveIsAtBottom}
    >
      {lines.length === 0 && (
        <div className={styles.muted}>
          {isRunning ? "막 시작했어요. 곧 한 일이 나와요." : "남은 기록이 없어요."}
        </div>
      )}
      {lines.map((line, index) => (
        <ActivityLine key={removedCount + index} text={removeActivityMarkdown(line)} />
      ))}
    </div>
  );
}

function ActivityLine({ text }: { text: string }) {
  return (
    <div className={styles.line} data-kind={findLineKind(text)} title={text}>
      {text}
    </div>
  );
}

function findLineKind(text: string): string | undefined {
  for (const [mark, kind] of Object.entries(KIND_BY_FIRST_MARK)) {
    if (text.startsWith(mark)) {
      return kind;
    }
  }
  return undefined;
}
