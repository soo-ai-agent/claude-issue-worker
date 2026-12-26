import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { runUrl } from "@/config/dashboard";
import { useGetComment } from "@/features/dashboard/hooks/use-get-comment";
import { useGetJobUrl } from "@/features/dashboard/hooks/use-get-job-url";
import type { ActivityLineView } from "@/features/dashboard/types/activity-line-view";
import { plainActivityLine } from "@/features/dashboard/utils/activity-line";
import { activityLines, activityMark } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface LiveActivityView {
  // 지금 그릴 활동 코멘트. 이슈 화면이 읽은 것과 2초마다 따로 읽은 것 가운데 새것
  readonly live: Comment | null;
  readonly lines: readonly ActivityLineView[];
  // 마지막으로 바뀐 지 몇 초 지났는지. 도는 동안 1초마다 다시 센다
  readonly secondsAgo: number;
  // 실시간 로그(GitHub 의 잡 화면) 주소. 도는 실행이 없으면 null
  readonly logUrl: string | null;
}

type LineKind = readonly [string, string];

// 줄 머리의 표시로 줄의 종류를 가린다. 색은 거들 뿐이고 표시 글자가 뜻을 함께 알린다
const LINE_KINDS: readonly LineKind[] = [
  ["⚠", "warn"],
  ["✅", "done"],
  ["❌", "fail"],
  ["💬", "say"],
];

function kindOfLine(line: string): string | null {
  return LINE_KINDS.find(([mark]: LineKind): boolean => line.startsWith(mark))?.[1] ?? null;
}

// 엔진이 지금까지의 줄 수를 남기면 줄마다 처음부터의 번호를 키로 써, 창이 밀려도 새 줄만 더해진다.
// 화면 낭독기도 role="log" 에서 새 줄만 읽는다. 표시가 없는 예전 코멘트는 창 안의 번호를 쓴다
function keyedLines(comment: Comment): ActivityLineView[] {
  const lines: string[] = activityLines(comment);
  const first: number = (activityMark(comment)?.total ?? lines.length) - lines.length;
  return lines.map((line: string, index: number): ActivityLineView => {
    const text: string = plainActivityLine(line);
    return { key: first + index, text: text, kind: kindOfLine(text) };
  });
}

/**
 * 역할의 활동 기록이 그릴 값입니다. 도는 동안(run 이 있으면)에는 활동 코멘트만 2초마다 다시 읽어요.
 *
 * @param comment - 실행의 활동 코멘트. 없으면 null.
 * @param run - 이 이슈의 끝나지 않은 역할 실행. 없으면 null.
 */
export function useLiveActivity(comment: Comment | null, run: WorkflowRun | null): LiveActivityView {
  const isRunning: boolean = run !== null;
  const commentQuery: UseQueryResult<Comment, Error> = useGetComment(comment?.id, isRunning);
  const jobUrlQuery: UseQueryResult<string, Error> = useGetJobUrl(run?.id ?? null);
  const [now, setNow] = useState<number>(Date.now);

  // 「몇 초 전 바뀜」을 1초마다 다시 센다. 시계는 React 밖의 것이라 타이머로 맞추고, 정리 함수에서 끈다
  useEffect((): (() => void) | undefined => {
    if (!isRunning) {
      return undefined;
    }
    const timer: number = window.setInterval((): void => setNow(Date.now()), 1000);
    return (): void => window.clearInterval(timer);
  }, [isRunning]);

  // 이슈 화면이 다시 읽은 코멘트가 더 새로울 수 있다
  const live: Comment | null = commentQuery.data !== undefined && comment !== null
    && commentQuery.data.id === comment.id && commentQuery.data.updated_at > comment.updated_at
    ? commentQuery.data
    : comment;
  return {
    live: live,
    lines: live === null ? [] : keyedLines(live),
    secondsAgo: live === null ? 0 : Math.max(0, Math.round((now - Date.parse(live.updated_at)) / 1000)),
    // 잡이 생기기 전이거나 못 읽으면 실행 화면 주소다
    logUrl: run === null ? null : jobUrlQuery.data ?? runUrl(run.id),
  };
}
