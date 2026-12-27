import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import { sortThreads } from "@/features/workspace/utils/threads";
import { findBusyRun, getLostRuns, isStartingInThread, isStoppedTurn, makeThreadId } from "@/features/workspace/utils/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import type { Workspace } from "@/types/workspace";

const SEND_WAIT_MS = 60 * 1000;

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
  const [searchParams, setSearchParams] = useSearchParams();
  const [freshThreadId] = useState<string>(() => makeThreadId(Date.now()));
  // GitHub 은 실행이 목록에 뜨기 전에 보내기 응답을 주므로 두 번 보내지 않게 기억해 둔다
  const [sentThreadId, setSentThreadId] = useState<string | null>(null);
  useEffect((): (() => void) | undefined => {
    if (sentThreadId === null) {
      return undefined;
    }
    const timer = window.setTimeout(() => setSentThreadId(null), SEND_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [sentThreadId]);
  const threadsQuery = useGetThreads(workspace.name);
  const runsQuery = useGetWorkspaceRuns();

  function selectThread(threadId: string) {
    setSearchParams({ thread: threadId });
  }

  function startThread() {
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

  const threads = sortThreads(threadsQuery.data);
  const threadId = searchParams.get("thread") ?? threads[0]?.id ?? freshThreadId;
  const thread = threads.find((found) => found.id === threadId) ?? null;
  const busy = findBusyRun(runsQuery.data, workspace.name);
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (busy !== null && sentThreadId !== null) {
    setSentThreadId(null);
  }
  const isWaitingForRun = busy === null && sentThreadId !== null;
  const turns: readonly Turn[] = thread?.turns ?? [];
  const now = Date.now();
  const lostRuns = getLostRuns(runsQuery.data, workspace.name, threadId, turns);
  const isQueuedHere = (isWaitingForRun && sentThreadId === threadId) || isStartingInThread(busy, threadId, turns);

  function markSent() {
    setSentThreadId(threadId);
    selectThread(threadId);
  }

  return {
    status: "success",
    threads: threads,
    threadId: threadId,
    turnRows: turns.map((turn): TurnRow => ({ turn: turn, isStopped: isStoppedTurn(turn, runsQuery.data, now) })),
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
