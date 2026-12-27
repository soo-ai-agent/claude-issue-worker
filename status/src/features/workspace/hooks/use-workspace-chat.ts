import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import { sortThreads } from "@/features/workspace/utils/threads";
import {
  findBusyRun,
  getLostRuns,
  isStartingInThread,
  isStoppedTurn,
  makeThreadId,
} from "@/features/workspace/utils/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import type { Workspace } from "@/types/workspace";

const SEND_WAIT_MS = 60 * 1000;

export interface TurnRow {
  turn: Turn;
  isStopped: boolean;
}

export type WorkspaceChatView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      threads: Thread[];
      threadId: string;
      turnRows: TurnRow[];
      lostRuns: WorkflowRun[];
      isQueuedHere: boolean;
      isNewThread: boolean;
      busy: WorkflowRun | null;
      isWaitingForRun: boolean;
      isRefetchError: boolean;
      selectThread: (threadId: string) => void;
      startThread: () => void;
      markSent: () => void;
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
  const turns: Turn[] = thread?.turns ?? [];
  const now = Date.now();
  const lostRuns = getLostRuns(runsQuery.data, workspace.name, threadId, turns);
  const isQueuedHere =
    (isWaitingForRun && sentThreadId === threadId) || isStartingInThread(busy, threadId, turns);

  function markSent() {
    setSentThreadId(threadId);
    selectThread(threadId);
  }

  return {
    status: "success",
    threads,
    threadId,
    turnRows: turns.map((turn): TurnRow => ({
      turn,
      isStopped: isStoppedTurn(turn, runsQuery.data, now),
    })),
    lostRuns,
    isQueuedHere,
    isNewThread: thread === null && !isQueuedHere && lostRuns.length === 0,
    busy,
    isWaitingForRun,
    isRefetchError: threadsQuery.isRefetchError,
    selectThread,
    startThread,
    markSent,
  };
}
