import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import { sortThreads } from "@/features/workspace/utils/threads";
import { busyRun, isStoppedTurn, lostRuns, newThreadId } from "@/features/workspace/utils/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import type { Workspace } from "@/types/workspace";

// 보낸 뒤 실행이 목록에 뜰 때까지 보내기를 막는다. 실행이 뜨지 않고 끝나도 이만큼 지나면 다시 보낼 수 있다
const SEND_WAIT_MS: number = 60 * 1000;

/** 대화의 차례 하나와, 그 차례가 「하는 중」으로 남은 채 실행이 끝났는지입니다. */
export interface TurnRow {
  readonly turn: Turn;
  readonly isStopped: boolean;
}

export type WorkspaceChatView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    // 마지막 차례가 늦은 대화부터
    readonly threads: readonly Thread[];
    // 지금 보는 대화. 주소에 없으면 가장 최근 대화, 그것도 없으면 새 대화
    readonly threadId: string;
    readonly turnRows: readonly TurnRow[];
    // 이 대화의 끝난 실행 가운데 차례를 하나도 남기지 못한 것
    readonly lostRuns: readonly WorkflowRun[];
    // 보냈지만 아직 대화에 차례가 생기지 않았다
    readonly isQueuedHere: boolean;
    // 아직 아무것도 없는 새 대화다
    readonly isNewThread: boolean;
    // 이 작업 공간에서 도는(또는 줄 선) 실행. 없으면 null
    readonly busy: WorkflowRun | null;
    // 보냈지만 실행이 아직 목록에 뜨지 않았다
    readonly isWaitingForRun: boolean;
    readonly isRefetchError: boolean;
    readonly selectThread: (threadId: string) => void;
    readonly startThread: () => void;
    // 보내기가 끝난 뒤 부른다. 보낸 대화를 기억하고 주소에 남긴다
    readonly markSent: () => void;
  };

export function useWorkspaceChat(workspace: Workspace): WorkspaceChatView {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  // 주소에 대화가 없을 때 새 대화 id 가 그릴 때마다 바뀌지 않게 한 번만 만든다
  const [freshThreadId] = useState<string>((): string => newThreadId(Date.now()));
  // 보내기 API 는 실행이 생기기 전에 돌아오므로, 실행이 목록에 뜰 때까지 보낸 대화를 기억해 두 번 보내지 않게 한다
  const [sentThreadId, setSentThreadId] = useState<string | null>(null);
  // 타이머(React 밖)와 맞춘다. 보낸 지 한참 지나도 실행이 뜨지 않으면 다시 보낼 수 있게 푼다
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
    setSearchParams({ thread: newThreadId(Date.now()) });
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
  const busy: WorkflowRun | null = busyRun(runsQuery.data, workspace.name);
  // 실행이 목록에 떴으면 보낸 대화를 더 기억하지 않는다. 그리는 중에 알아채 바로 지운다(앞의 값과 견줘 상태를 맞추는 React 의 방식)
  if (busy !== null && sentThreadId !== null) {
    setSentThreadId(null);
  }
  const isWaitingForRun: boolean = busy === null && sentThreadId !== null;
  const turns: readonly Turn[] = thread?.turns ?? [];
  const now: number = Date.now();
  const lost: WorkflowRun[] = lostRuns(runsQuery.data, workspace.name, threadId, turns);
  const isQueuedHere: boolean = (isWaitingForRun && sentThreadId === threadId)
    || (busy !== null && busy.display_title.endsWith(`/${threadId}`) && !turns.some((turn: Turn): boolean => turn.run === busy.id));

  // 이른 return 아래에서 좁힌 값(threadId)을 쓰므로 화살표 함수다
  const markSent: () => void = (): void => {
    setSentThreadId(threadId);
    setSearchParams({ thread: threadId });
  };

  return {
    status: "success",
    threads: threads,
    threadId: threadId,
    turnRows: turns.map((turn: Turn): TurnRow => ({ turn: turn, isStopped: isStoppedTurn(turn, runsQuery.data, now) })),
    lostRuns: lost,
    isQueuedHere: isQueuedHere,
    isNewThread: thread === null && !isQueuedHere && lost.length === 0,
    busy: busy,
    isWaitingForRun: isWaitingForRun,
    isRefetchError: threadsQuery.isRefetchError,
    selectThread: selectThread,
    startThread: startThread,
    markSent: markSent,
  };
}
