import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { type ReactNode, type UIEvent, useEffect, useLayoutEffect, useRef, useState, type JSX, type RefObject } from "react";

import { getRunUrl } from "@/config/dashboard";
import styles from "@/features/dashboard/components/live-activity.module.css";
import { removeActivityMarkdown } from "@/features/dashboard/utils/activity-line";
import { findActivityMark, getActivityLines } from "@/features/dashboard/utils/work-rounds";
import { commentOptions, jobUrlOptions } from "@/lib/github/issue";
import type { Comment, WorkflowRun } from "@/types/github";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

const NEAR_BOTTOM_PX: number = 24;
const KIND_BY_FIRST_MARK: Record<string, string> = { "⚠": "warn", "✅": "done", "❌": "fail", "💬": "say" };

export function EndedActivity({ comment, label }: { comment: Comment; label: string }): JSX.Element {
  return (
    <section className={styles.activity} aria-label={label}>
      <h4 className={styles.title}>
        <span className={styles.ended}>끝남</span>
        {label}
        <LastChange comment={comment}>{getShortTimeText(comment.updated_at)}</LastChange>
      </h4>
      <ActivityLog comment={comment} label={label} emptyText="남은 기록이 없어요." />
    </section>
  );
}

interface LiveActivityProps {
  comment: Comment | null;
  run: WorkflowRun;
}

export function LiveActivity({ comment, run }: LiveActivityProps): JSX.Element {
  const commentQuery: UseQueryResult<Comment, Error> = useQuery({ ...commentOptions(comment?.id ?? 0), enabled: comment !== null });
  const latestComment: Comment | null = pickNewerComment(comment, commentQuery.data);
  return (
    <section className={styles.activity} aria-label="실시간 활동">
      <h4 className={styles.title}>
        <span className={styles.live}>
          <span className={styles.dot} aria-hidden="true" />
          실시간
        </span>
        활동
        {latestComment === null ? (
          <span className={styles.when}>첫 기록을 기다리는 중</span>
        ) : (
          <LastChange comment={latestComment}>
            <SecondsAgo time={latestComment.updated_at} />
          </LastChange>
        )}
      </h4>
      <ActivityLog comment={latestComment} label="활동" emptyText="막 시작했어요. 곧 한 일이 나와요." />
      <LiveLogLink run={run} />
    </section>
  );
}

function LiveLogLink({ run }: { run: WorkflowRun }): JSX.Element {
  const jobUrlQuery: UseQueryResult<string, Error> = useQuery(jobUrlOptions(run.id));
  return (
    <p className={styles.footer}>
      10초쯤 늦게 보여요.{" "}
      <a href={jobUrlQuery.data ?? getRunUrl(run.id)} target="_blank" rel="noopener noreferrer">
        GitHub 에서 실시간 로그 보기(새 탭)
      </a>
    </p>
  );
}

function pickNewerComment(comment: Comment | null, reloadedComment: Comment | undefined): Comment | null {
  if (comment === null || reloadedComment === undefined) {
    return comment;
  }
  return reloadedComment.updated_at > comment.updated_at ? reloadedComment : comment;
}

function LastChange({ comment, children }: { comment: Comment; children: ReactNode }): JSX.Element {
  return (
    <a className={styles.when} href={comment.html_url} title={`${getFullTimeText(comment.updated_at)} · GitHub 에서 보기`}>
      {children}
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
  emptyText: string;
}

function ActivityLog({ comment, label, emptyText }: ActivityLogProps): JSX.Element {
  const logRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const isAtBottomRef: RefObject<boolean> = useRef(true);

  useLayoutEffect((): void => {
    const log: HTMLDivElement | null = logRef.current;
    if (log !== null && isAtBottomRef.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [comment?.updated_at]);

  function saveIsAtBottom(event: UIEvent<HTMLDivElement>): void {
    const log: HTMLDivElement = event.currentTarget;
    const hiddenBelow: number = log.scrollHeight - log.scrollTop - log.clientHeight;
    isAtBottomRef.current = hiddenBelow < NEAR_BOTTOM_PX;
  }

  const lines: string[] = comment === null ? [] : getActivityLines(comment);
  // 엔진이 앞줄을 지우면 index 가 밀려, 화면 낭독기가 읽은 줄을 또 읽는다
  const totalCount: number = comment === null ? 0 : (findActivityMark(comment)?.total ?? lines.length);
  const removedCount: number = totalCount - lines.length;

  return (
    <div ref={logRef} className={styles.log} role="log" aria-label={`${label} 기록`} tabIndex={0} onScroll={saveIsAtBottom}>
      {lines.length === 0 ? <div className={styles.muted}>{emptyText}</div> : <></>}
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
    <div className={styles.line} data-kind={getLineKind(text)} title={text}>
      {text}
    </div>
  );
}

function getLineKind(text: string): string {
  for (const [mark, kind] of Object.entries(KIND_BY_FIRST_MARK)) {
    if (text.startsWith(mark)) {
      return kind;
    }
  }
  return "plain";
}
