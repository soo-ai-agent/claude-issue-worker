import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { getRunUrl } from "@/config/dashboard";
import { useGetComment } from "@/features/dashboard/hooks/use-get-comment";
import { useGetJobUrl } from "@/features/dashboard/hooks/use-get-job-url";
import type { ActivityLineView } from "@/features/dashboard/types/activity-line-view";
import { removeActivityMarkdown } from "@/features/dashboard/utils/activity-line";
import { getActivityLines, findActivityMark } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface LiveActivityView {
  readonly latestComment: Comment | null;
  readonly lines: readonly ActivityLineView[];
  readonly secondsAgo: number;
  readonly liveLogUrl: string | null;
}

type LineKind = readonly [string, string];

const LINE_KINDS: readonly LineKind[] = [
  ["⚠", "warn"],
  ["✅", "done"],
  ["❌", "fail"],
  ["💬", "say"],
];

function findLineKind(line: string): string | null {
  return LINE_KINDS.find(([mark]: LineKind): boolean => line.startsWith(mark))?.[1] ?? null;
}

// 엔진은 마지막 줄들만 남기므로, 처음부터 센 번호를 key 로 써야 화면 낭독기가 새 줄만 읽는다
function makeLineViews(comment: Comment): ActivityLineView[] {
  const lines: string[] = getActivityLines(comment);
  const firstLineNumber: number = (findActivityMark(comment)?.total ?? lines.length) - lines.length;
  return lines.map((line: string, index: number): ActivityLineView => {
    const text: string = removeActivityMarkdown(line);
    return { lineNumber: firstLineNumber + index, text: text, kind: findLineKind(text) };
  });
}

export function useLiveActivity(comment: Comment | null, run: WorkflowRun | null): LiveActivityView {
  const isRunning: boolean = run !== null;
  const commentQuery: UseQueryResult<Comment, Error> = useGetComment(comment?.id, isRunning);
  const jobUrlQuery: UseQueryResult<string, Error> = useGetJobUrl(run?.id ?? null);
  const [now, setNow] = useState<number>(Date.now);

  useEffect((): (() => void) | undefined => {
    if (!isRunning) {
      return undefined;
    }
    const timer: number = window.setInterval((): void => setNow(Date.now()), 1000);
    return (): void => window.clearInterval(timer);
  }, [isRunning]);

  const latestComment: Comment | null = commentQuery.data !== undefined && comment !== null
    && commentQuery.data.id === comment.id && commentQuery.data.updated_at > comment.updated_at
    ? commentQuery.data
    : comment;
  return {
    latestComment: latestComment,
    lines: latestComment === null ? [] : makeLineViews(latestComment),
    secondsAgo: latestComment === null ? 0 : Math.max(0, Math.round((now - Date.parse(latestComment.updated_at)) / 1000)),
    liveLogUrl: run === null ? null : jobUrlQuery.data ?? getRunUrl(run.id),
  };
}
