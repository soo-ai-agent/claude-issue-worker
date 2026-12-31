import { type UseQueryResult } from "@tanstack/react-query";
import { type UIEvent, useEffect, useLayoutEffect, useRef, useState, type JSX, type RefObject } from "react";

import { getRunUrl } from "@/config/dashboard";
import styles from "@/features/dashboard/components/live-activity.module.css";
import { removeActivityMarkdown } from "@/features/dashboard/utils/activity-line";
import { findActivityMark, getActivityLines } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import { useGetJobUrl } from "@/hooks/use-get-job-url";
import { useGetComment } from "@/hooks/use-get-comment";

const NEAR_BOTTOM_PX: number = 24;
const KIND_BY_FIRST_MARK = { "⚠": "warn", "✅": "done", "❌": "fail", "💬": "say" };

interface LiveActivityProps {
  comment: Comment | null;
  run: WorkflowRun | null;
  label?: string;
}

export function LiveActivity({ comment, run, label = "활동" }: LiveActivityProps): JSX.Element {
  const isRunning: boolean = run !== null;
  const commentQuery: UseQueryResult<Comment, Error> = useGetComment(comment?.id, isRunning);
  const jobUrlQuery: UseQueryResult<string, Error> = useGetJobUrl(run?.id ?? null);
  const latestComment: Comment | null = pickNewerComment(comment, commentQuery.data);
  if (latestComment === null && !isRunning) {
    return <></>;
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
        <LastChange comment={latestComment} isRunning={isRunning} />
      </h4>
      <ActivityLog comment={latestComment} label={label} isRunning={isRunning} />
      {run !== null ? (
        <p className={styles.footer}>
          10초쯤 늦게 보여요.{" "}
          <a href={jobUrlQuery.data ?? getRunUrl(run.id)} target="_blank" rel="noopener noreferrer">
            GitHub 에서 실시간 로그 보기(새 탭)
          </a>
        </p>
      ) : (
        <></>
      )}
    </section>
  );
}

function pickNewerComment(comment: Comment | null, reloaded: Comment | undefined): Comment | null {
  if (comment === null || reloaded === undefined || reloaded.id !== comment.id) {
    return comment;
  }
  return reloaded.updated_at > comment.updated_at ? reloaded : comment;
}

function LastChange({ comment, isRunning }: { comment: Comment | null; isRunning: boolean }): JSX.Element {
  if (comment === null) {
    return <span className={styles.when}>첫 기록을 기다리는 중</span>;
  }
  const time: string = comment.updated_at;
  return (
    <a className={styles.when} href={comment.html_url} title={`${getFullTimeText(time)} · GitHub 에서 보기`}>
      {isRunning ? <SecondsAgo time={time} /> : getShortTimeText(time)}
    </a>
  );
}

function SecondsAgo({ time }: { time: string }): string {
  const [now, setNow] = useState<number>((): number => Date.now());

  useEffect((): (() => void) => {
    const timer: number = window.setInterval((): void => setNow(Date.now()), 1000);
    return (): void => window.clearInterval(timer);
  }, []);

  const seconds: number = Math.round((now - Date.parse(time)) / 1000);
  return `${Math.max(0, seconds)}초 전 바뀜`;
}

interface ActivityLogProps {
  comment: Comment | null;
  label: string;
  isRunning: boolean;
}

function ActivityLog({ comment, label, isRunning }: ActivityLogProps): JSX.Element {
  const logRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const isAtBottomRef: RefObject<boolean> = useRef(true);

  useLayoutEffect((): void => {
    const log: HTMLDivElement | null = logRef.current;
    if (log !== null && isAtBottomRef.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [comment?.updated_at]);

  function saveIsAtBottom(event: UIEvent<HTMLDivElement>): void {
    const log: EventTarget & HTMLDivElement = event.currentTarget;
    const hiddenBelow: number = log.scrollHeight - log.scrollTop - log.clientHeight;
    isAtBottomRef.current = hiddenBelow < NEAR_BOTTOM_PX;
  }

  const lines: string[] = comment === null ? [] : getActivityLines(comment);
  // 엔진이 앞줄을 지우므로 index 만 key 로 쓰면 화면 낭독기가 읽은 줄을 또 읽는다
  const totalCount: number = comment === null ? 0 : (findActivityMark(comment)?.total ?? lines.length);
  const removedCount: number = totalCount - lines.length;

  return (
    <div ref={logRef} className={styles.log} role="log" aria-label={`${label} 기록`} tabIndex={0} onScroll={saveIsAtBottom}>
      {lines.length === 0 ? <div className={styles.muted}>{isRunning ? "막 시작했어요. 곧 한 일이 나와요." : "남은 기록이 없어요."}</div> : <></>}
      {lines.map(
        (line: string, index: number): JSX.Element => (
          <ActivityLine key={removedCount + index} text={removeActivityMarkdown(line)} />
        ),
      )}
    </div>
  );
}

function ActivityLine({ text }: { text: string }): JSX.Element {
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
