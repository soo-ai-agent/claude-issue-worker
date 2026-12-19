import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { type JSX, type UIEvent, useEffect, useLayoutEffect, useRef, useState } from "react";

import { fetchComment, issueQueryKeys } from "@/api/issue";
import { LIVE_INTERVAL_MS } from "@/config/dashboard";
import { useGetJobUrl } from "@/features/dashboard/hooks/use-get-job-url";
import { activityLines, activityMark } from "@/features/dashboard/utils/work-rounds";
import type { Comment, WorkflowRun } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/live-activity.module.css";

// 맨 아래에서 이만큼 안이면 새 줄을 따라 내려간다
const STICK_DISTANCE_PX: number = 24;

interface LiveActivityProps {
  // 실행의 📡 활동 코멘트. 실행이 없으면 마지막 활동 코멘트(activityOfRun)
  readonly comment: Comment | undefined;
  // 이 이슈의 끝나지 않은 역할 실행
  readonly run: WorkflowRun | null;
  // 머리 줄의 이름. 활동 탭처럼 여러 기록을 늘어놓을 때 "일꾼 활동" 처럼 누구의 기록인지 밝힌다
  readonly label?: string;
}

// 줄 머리의 표시로 줄의 종류를 가린다. 색은 거들 뿐이고 표시 글자가 뜻을 함께 알린다
const LINE_KINDS: readonly (readonly [string, string])[] = [
  ["⚠", "warn"],
  ["✅", "done"],
  ["❌", "fail"],
  ["💬", "say"],
];

// Claude 의 말(💬) 머리에 붙은 마크다운 표시: "## ", "- ", "* ", "> ", "1. "
const SAY_MARK: string = "💬";
const LEADING_MARKDOWN: RegExp = /^(?:#{1,6}\s+|[-*+]\s+|>\s*|\d+\.\s+)+/;

/** 💬 줄의 말 앞에 붙은 마크다운 표시를 뺍니다. 로그는 마크다운으로 그리지 않아 표시가 그대로 보이기 때문이에요. */
function plainActivityLine(line: string): string {
  if (!line.startsWith(SAY_MARK)) {
    return line;
  }
  const said: string = line.slice(SAY_MARK.length).trimStart();
  return `${SAY_MARK} ${said.replace(LEADING_MARKDOWN, "")}`;
}

function kindOfLine(line: string): string | undefined {
  return LINE_KINDS.find(([mark]: readonly [string, string]) => line.startsWith(mark))?.[1];
}

function secondsAgo(time: string, now: number): number {
  return Math.max(0, Math.round((now - Date.parse(time)) / 1000));
}

// 엔진이 지금까지의 줄 수를 남기면 줄마다 처음부터의 번호를 키로 써, 창이 밀려도 새 줄만 더해진다.
// 화면 낭독기도 role="log" 에서 새 줄만 읽는다. 표시가 없는 예전 코멘트는 창 안의 번호를 쓴다
function keyedLines(comment: Comment): [number, string][] {
  const lines: string[] = activityLines(comment);
  const first: number = (activityMark(comment)?.total ?? lines.length) - lines.length;
  return lines.map((line: string, index: number): [number, string] => [first + index, plainActivityLine(line)]);
}

/**
 * 역할이 한 일을 터미널처럼 보여 줍니다. 도는 동안에는 활동 코멘트만 2초마다 다시 읽어요.
 * 엔진이 코멘트를 10초마다 고치므로, 한 줄씩 바로 보려면 GitHub Actions 의 잡 로그를 열어요.
 */
export function LiveActivity({ comment, run, label = "활동" }: LiveActivityProps): JSX.Element | null {
  const isRunning: boolean = run !== null;
  const commentQuery: UseQueryResult<Comment, Error> = useQuery({
    queryKey: issueQueryKeys.comment(comment?.id ?? 0),
    queryFn: (): Promise<Comment> => fetchComment(comment?.id ?? 0),
    enabled: comment !== undefined && isRunning,
    refetchInterval: LIVE_INTERVAL_MS,
  });
  const logUrl: string | undefined = useGetJobUrl(run?.id ?? null);
  const [now, setNow] = useState<number>(Date.now);
  const logRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef<boolean>(true);

  // 이슈 화면이 다시 읽은 코멘트가 더 새로울 수 있다
  const live: Comment | undefined = commentQuery.data !== undefined && comment !== undefined
    && commentQuery.data.id === comment.id && commentQuery.data.updated_at > comment.updated_at
    ? commentQuery.data
    : comment;
  const lines: [number, string][] = live === undefined ? [] : keyedLines(live);

  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }
    const timer: number = window.setInterval(() => setNow(Date.now()), 1000);
    return (): void => window.clearInterval(timer);
  }, [isRunning]);

  useLayoutEffect(() => {
    const log: HTMLDivElement | null = logRef.current;
    if (log !== null && stickRef.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [live?.updated_at]);

  if (live === undefined && !isRunning) {
    return null;
  }

  function followScroll(event: UIEvent<HTMLDivElement>): void {
    const log: HTMLDivElement = event.currentTarget;
    stickRef.current = log.scrollHeight - log.scrollTop - log.clientHeight < STICK_DISTANCE_PX;
  }

  return (
    <section className={styles.activity} aria-label={isRunning ? `실시간 ${label}` : label}>
      {/* 늘 "진행 상황", "활동 기록" 같은 구획(h3) 안에 놓여 한 단계 낮춘다 */}
      <h4 className={styles.title}>
        {isRunning
          ? <span className={styles.live}><span className={styles.dot} aria-hidden="true" />실시간</span>
          : <span className={styles.ended}>끝남</span>}
        {label}
        {live === undefined
          ? <span className={styles.when}>첫 기록을 기다리는 중</span>
          : (
            <a className={styles.when} href={live.html_url} title={`${fullTimeText(live.updated_at)} · GitHub 에서 보기`}>
              {isRunning ? `${secondsAgo(live.updated_at, now)}초 전 바뀜` : shortTimeText(live.updated_at)}
            </a>
          )}
      </h4>
      <div ref={logRef} className={styles.log} role="log" aria-label={`${label} 기록`} tabIndex={0} onScroll={followScroll}>
        {lines.length === 0
          ? <div className={styles.muted}>{isRunning ? "역할이 막 시작했어요. 곧 한 일이 여기에 나와요." : "남은 기록이 없어요."}</div>
          : lines.map(([key, line]: [number, string]) => (
            <div key={key} className={styles.line} data-kind={kindOfLine(line)} title={line}>{line}</div>
          ))}
      </div>
      {isRunning && logUrl !== undefined
        ? (
          <p className={styles.footer}>
            여기는 10초쯤 늦게 바뀌어요. 한 줄씩 바로 보려면{" "}
            <a href={logUrl} target="_blank" rel="noopener noreferrer">GitHub Actions 실시간 로그(새 탭)</a>를 여세요.
          </p>
        )
        : null}
    </section>
  );
}
