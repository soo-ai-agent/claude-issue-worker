import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import { sortThreads } from "@/features/workspace/utils/threads";
import { findBusyRun, isStoppedTurn, getLostRuns, makeThreadId } from "@/features/workspace/utils/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import type { Workspace } from "@/types/workspace";

const SEND_WAIT_MS: number = 60 * 1000;

export interface TurnRow {
  readonly turn: Turn;
  readonly isStopped: boolean;
}

export type WorkspaceChatView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly threads: readonly Thread[];
    readonly threadId: string;
    readonly turnRows: readonly TurnRow[];
    readonly lostRuns: readonly WorkflowRun[];
    readonly isQueuedHere: boolean;
    readonly isNewThread: boolean;
    readonly busy: WorkflowRun | null;
    readonly isWaitingForRun: boolean;
    readonly isRefetchError: boolean;
    readonly selectThread: (threadId: string) => void;
    readonly startThread: () => void;
    readonly markSent: () => void;
  };

export function useWorkspaceChat(workspace: Workspace): WorkspaceChatView {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const [freshThreadId] = useState<string>((): string => makeThreadId(Date.now()));
  // GitHub 은 실행이 목록에 뜨기 전에 보내기 응답을 주므로 두 번 보내지 않게 기억해 둔다
  const [sentThreadId, setSentThreadId] = useState<string | null>(null);
  useEffect((): (() => void) | undefined => {
    if (sentThreadId === null) {
      return undefined;
    }
    const timer: number = window.setTimeout((): void => setSentThreadId(null), SEND_WAIT_MS);
    return (): void => window.clearTimeout(timer);
  }, [sentThreadId]);
  const threadsQuery: UseQueryResult<readonly Thread[], Error> = useGetThreads(workspace.name);
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();

  function selectThread(threadId: string): void {
    setSearchParams({ thread: threadId });
  }

  function startThread(): void {
    setSearchParams({ thread: makeThreadId(Date.now()) });
  }

  if (threadsQuery.isPending || runsQuery.isPending) {
    return { status: "pending" };
  }
  if (threadsQuery.isLoadingError) {
    return { status: "error", error: threadsQuery.error };
  }
  if (runsQuery.isLoadingError) {
    return { status: "error", error: runsQuery.error };
  }

  const threads: Thread[] = sortThreads(threadsQuery.data);
  const threadId: string = searchParams.get("thread") ?? threads[0]?.id ?? freshThreadId;
  const thread: Thread | null = threads.find((found: Thread): boolean => found.id === threadId) ?? null;
  const busy: WorkflowRun | null = findBusyRun(runsQuery.data, workspace.name);
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (busy !== null && sentThreadId !== null) {
    setSentThreadId(null);
  }
  const isWaitingForRun: boolean = busy === null && sentThreadId !== null;
  const turns: readonly Turn[] = thread?.turns ?? [];
  const now: number = Date.now();
  const lostRuns: WorkflowRun[] = getLostRuns(runsQuery.data, workspace.name, threadId, turns);
  const isQueuedHere: boolean = (isWaitingForRun && sentThreadId === threadId)
    || (busy !== null && busy.display_title.endsWith(`/${threadId}`) && !turns.some((turn: Turn): boolean => turn.run === busy.id));

  const markSent: () => void = (): void => {
    setSentThreadId(threadId);
    setSearchParams({ thread: threadId });
  };

  return {
    status: "success",
    threads: threads,
    threadId: threadId,
    turnRows: turns.map((turn: Turn): TurnRow => ({ turn: turn, isStopped: isStoppedTurn(turn, runsQuery.data, now) })),
    lostRuns: lostRuns,
    isQueuedHere: isQueuedHere,
    isNewThread: thread === null && !isQueuedHere && lostRuns.length === 0,
    busy: busy,
    isWaitingForRun: isWaitingForRun,
    isRefetchError: threadsQuery.isRefetchError,
    selectThread: selectThread,
    startThread: startThread,
    markSent: markSent,
  };
}
