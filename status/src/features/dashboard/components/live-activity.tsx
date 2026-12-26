import { type JSX, type RefObject, type UIEvent, useLayoutEffect, useRef } from "react";

import { type LiveActivityView, useLiveActivity } from "@/features/dashboard/hooks/use-live-activity";
import type { ActivityLineView } from "@/features/dashboard/types/activity-line-view";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./live-activity.module.css";

const STICK_DISTANCE_PX: number = 24;

export interface LiveActivityProps {
  readonly comment: Comment | null;
  readonly run: WorkflowRun | null;
  readonly label?: string;
}

export function LiveActivity({ comment, run, label = "활동" }: LiveActivityProps): JSX.Element {
  const isRunning: boolean = run !== null;
  const view: LiveActivityView = useLiveActivity(comment, run);
  const logRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const stickRef: RefObject<boolean> = useRef<boolean>(true);

  useLayoutEffect((): void => {
    const log: HTMLDivElement | null = logRef.current;
    if (log !== null && stickRef.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [view.live?.updated_at]);

  if (view.live === null && !isRunning) {
    return <></>;
  }

  function followScroll(event: UIEvent<HTMLDivElement>): void {
    stickRef.current = event.currentTarget.scrollHeight - event.currentTarget.scrollTop - event.currentTarget.clientHeight < STICK_DISTANCE_PX;
  }

  return (
    <section className={styles.activity} aria-label={isRunning ? `실시간 ${label}` : label}>
      <h4 className={styles.title}>
        {isRunning
          ? <span className={styles.live}><span className={styles.dot} aria-hidden="true" />실시간</span>
          : <span className={styles.ended}>끝남</span>}
        {label}
        {view.live === null
          ? <span className={styles.when}>첫 기록을 기다리는 중</span>
          : (
            <a className={styles.when} href={view.live.html_url} title={`${fullTimeText(view.live.updated_at)} · GitHub 에서 보기`}>
              {isRunning ? `${view.secondsAgo}초 전 바뀜` : shortTimeText(view.live.updated_at)}
            </a>
          )}
      </h4>
      <div ref={logRef} className={styles.log} role="log" aria-label={`${label} 기록`} tabIndex={0} onScroll={followScroll}>
        {view.lines.length === 0
          ? <div className={styles.muted}>{isRunning ? "막 시작했어요. 곧 한 일이 나와요." : "남은 기록이 없어요."}</div>
          : view.lines.map((line: ActivityLineView): JSX.Element => (
            <div key={line.lineNumber} className={styles.line} data-kind={line.kind ?? undefined} title={line.text}>{line.text}</div>
          ))}
      </div>
      {view.logUrl === null
        ? null
        : (
          <p className={styles.footer}>
            10초쯤 늦게 보여요.{" "}
            <a href={view.logUrl} target="_blank" rel="noopener noreferrer">실시간 로그 보기(새 탭)</a>
          </p>
        )}
    </section>
  );
}
