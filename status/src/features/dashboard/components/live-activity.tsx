import { type JSX, type RefObject, type UIEvent, useLayoutEffect, useRef } from "react";

import { type LiveActivityView, useLiveActivity } from "@/features/dashboard/hooks/use-live-activity";
import type { ActivityLineView } from "@/features/dashboard/types/activity-line-view";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./live-activity.module.css";

// 맨 아래에서 이만큼 안이면 새 줄을 따라 내려간다
const STICK_DISTANCE_PX: number = 24;

export interface LiveActivityProps {
  // 실행의 📡 활동 코멘트. 실행이 없으면 마지막 활동 코멘트(activityOfRun). 없으면 null
  readonly comment: Comment | null;
  // 이 이슈의 끝나지 않은 역할 실행
  readonly run: WorkflowRun | null;
  // 머리 줄의 이름. 활동 탭처럼 여러 기록을 늘어놓을 때 "일꾼 활동" 처럼 누구의 기록인지 밝힌다
  readonly label?: string;
}

/**
 * 역할이 한 일을 터미널처럼 보여 줍니다. 도는 동안에는 활동 코멘트만 2초마다 다시 읽어요.
 * 엔진이 코멘트를 10초마다 고치므로, 한 줄씩 바로 보려면 GitHub Actions 의 잡 로그를 열어요.
 */
export function LiveActivity({ comment, run, label = "활동" }: LiveActivityProps): JSX.Element {
  const isRunning: boolean = run !== null;
  const view: LiveActivityView = useLiveActivity(comment, run);
  const logRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const stickRef: RefObject<boolean> = useRef<boolean>(true);

  // 새 줄이 오면, 맨 아래를 보고 있던 경우에만 따라 내려간다. 스크롤 위치는 React 가 그리지 않는 값이라 ref 로 맞춘다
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
      {/* 늘 "진행 상황", "활동 기록" 같은 구획(h3) 안에 놓여 한 단계 낮춘다 */}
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
            <div key={line.key} className={styles.line} data-kind={line.kind ?? undefined} title={line.text}>{line.text}</div>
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
