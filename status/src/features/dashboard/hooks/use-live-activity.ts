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

interface LineMark {
  readonly mark: string;
  readonly kind: string;
}

const LINE_MARKS: readonly LineMark[] = [
  { mark: "⚠", kind: "warn" },
  { mark: "✅", kind: "done" },
  { mark: "❌", kind: "fail" },
  { mark: "💬", kind: "say" },
];

function findLineKind(line: string): string | null {
  return LINE_MARKS.find((lineMark: LineMark): boolean => line.startsWith(lineMark.mark))?.kind ?? null;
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

function pickNewerComment(comment: Comment | null, reloaded: Comment | undefined): Comment | null {
  if (comment === null || reloaded === undefined || reloaded.id !== comment.id) {
    return comment;
  }
  return reloaded.updated_at > comment.updated_at ? reloaded : comment;
}

function getSecondsAgo(time: string, now: number): number {
  return Math.max(0, Math.round((now - Date.parse(time)) / 1000));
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

  const latestComment: Comment | null = pickNewerComment(comment, commentQuery.data);
  return {
    latestComment: latestComment,
    lines: latestComment === null ? [] : makeLineViews(latestComment),
    secondsAgo: latestComment === null ? 0 : getSecondsAgo(latestComment.updated_at, now),
    liveLogUrl: run === null ? null : jobUrlQuery.data ?? getRunUrl(run.id),
  };
}
