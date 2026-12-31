import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSearchParams, useOutletContext } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS } from "@/config/refresh-interval";
import { TurnItem } from "@/features/workspace/components/turn-item";
import { ChatComposer } from "@/features/workspace/components/workspace-chat/chat-composer";
import {
  findBusyRun,
  getLostRuns,
  hasRunningThread,
  isStartingInThread,
  isStoppedTurn,
} from "@/features/workspace/utils/workspace";
import { threadsOptions, workspaceRunsOptions } from "@/lib/github/workspace";
import { getRunStatus } from "@/utils/run-status";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "@/features/workspace/components/workspace-chat/workspace-chat.module.css";
import type { Thread, Workspace } from "@/types/shared";

const SEND_WAIT_MS = 60 * 1000;

export function WorkspaceChatRoute() {
  const workspace = useOutletContext<Workspace>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [firstThreadId] = useState(makeThreadId);
  // GitHub 은 실행이 목록에 뜨기 전에 답하므로, 두 번 보내지 않게 기억해 둔다
  const [sentThreadId, setSentThreadId] = useState<string | null>(null);
  const runsQuery = useQuery(workspaceRunsOptions());
  const threadsQuery = useQuery({
    ...threadsOptions(workspace.name),
    refetchInterval: (query) => {
      const isRunning = hasRunningThread(query.state.data ?? [], runsQuery.data ?? [], Date.now());
      return isRunning ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS;
    },
  });

  useEffect(() => {
    if (sentThreadId === null) {
      return;
    }
    const timer = window.setTimeout(() => setSentThreadId(null), SEND_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [sentThreadId]);

  if (threadsQuery.isPending || runsQuery.isPending) {
    return <QueryLoading />;
  }
  if (threadsQuery.isLoadingError) {
    return <QueryErrorNotice error={threadsQuery.error} />;
  }
  if (runsQuery.isLoadingError) {
    return <QueryErrorNotice error={runsQuery.error} />;
  }

  const runs = runsQuery.data;
  const threads = sortThreads(threadsQuery.data);
  const threadId = searchParams.get("thread") ?? threads[0]?.id ?? firstThreadId;
  const thread = threads.find((item) => item.id === threadId);
  const turns = thread?.turns ?? [];
  // 조회한 내용이 같아도 이 값은 바뀌어, 답 없이 끝난 차례를 다시 살핀다
  const now = threadsQuery.dataUpdatedAt;

  const busyRun = findBusyRun(runs, workspace.name);
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (busyRun !== null && sentThreadId !== null) {
    setSentThreadId(null);
  }
  const isWaitingForRun = busyRun === null && sentThreadId !== null;
  const isSentHere = isWaitingForRun && sentThreadId === threadId;
  const isQueuedHere = isSentHere || isStartingInThread(busyRun, threadId, turns);
  const lostRuns = getLostRuns(runs, workspace.name, threadId, turns);
  const isNewThread = thread === undefined && !isQueuedHere && lostRuns.length === 0;

  function openThread(id: string) {
    setSearchParams({ thread: id });
  }

  function startThread() {
    openThread(makeThreadId());
  }

  function markSent() {
    setSentThreadId(threadId);
    openThread(threadId);
  }

  return (
    <div className={styles.columns}>
      <ThreadList
        threads={threads}
        threadId={threadId}
        onSelect={openThread}
        onStart={startThread}
      />
      <section className={styles.conversation} aria-label="대화">
        <RefetchFailure isRefetchError={threadsQuery.isRefetchError} />
        {isNewThread && (
          <EmptyState title="새 대화예요." description="아래 칸에 할 일을 적어 보내 주세요." />
        )}
        {turns.length > 0 && (
          <ol className={styles.turns}>
            {turns.map((turn) => (
              <TurnItem
                key={turn.run}
                turn={turn}
                workspaceName={workspace.name}
                threadId={threadId}
                isStopped={isStoppedTurn(turn, runs, now)}
              />
            ))}
          </ol>
        )}
        {lostRuns.map((run) => (
          <p key={run.id} className={styles.empty}>
            보낸 요청 하나가 대화를 남기지 못하고 끝났어요 ({getRunStatus(run).label}).{" "}
            <a href={run.html_url}>GitHub 에서 보기</a>
          </p>
        ))}
        {isQueuedHere && (
          <p className={styles.empty}>보냈어요. 실행이 시작되면 요청이 여기에 보여요.</p>
        )}
        <ChatComposer
          // key 가 없으면 다른 작업으로 옮겨도 앞 작업의 요청 글이 남는다
          key={workspace.name}
          workspace={workspace}
          threadId={threadId}
          busyRun={busyRun}
          isWaitingForRun={isWaitingForRun}
          onSent={markSent}
          onStartThread={startThread}
        />
      </section>
    </div>
  );
}

interface ThreadListProps {
  threads: Thread[];
  threadId: string;
  onSelect: (threadId: string) => void;
  onStart: () => void;
}

function ThreadList({ threads, threadId, onSelect, onStart }: ThreadListProps) {
  return (
    <aside className={styles.threads}>
      <Button onClick={onStart}>새 대화 시작</Button>
      <h3 className={styles.threadsTitle}>
        지난 대화 <span className={styles.threadCount}>{threads.length}개</span>
      </h3>
      {threads.length === 0 && <EmptyState compact title="아직 나눈 대화가 없어요." />}
      <ul className={styles.threadList}>
        {threads.map((thread) => {
          const lastTime = getLastTurnTime(thread);
          return (
            <li key={thread.id}>
              <Button
                className={styles.threadButton}
                aria-current={thread.id === threadId ? "true" : undefined}
                onClick={() => onSelect(thread.id)}
              >
                <span className={styles.threadTitle} title={thread.title}>
                  {thread.title}
                </span>
                {lastTime !== "" && (
                  <time
                    className={styles.threadTime}
                    dateTime={lastTime}
                    title={getFullTimeText(lastTime)}
                  >
                    {getShortTimeText(lastTime)}
                  </time>
                )}
              </Button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

function sortThreads(threads: Thread[]): Thread[] {
  return threads.toSorted((left, right) =>
    getLastTurnTime(right).localeCompare(getLastTurnTime(left)),
  );
}

function getLastTurnTime(thread: Thread): string {
  return thread.turns.at(-1)?.at ?? "";
}

function makeThreadId(): string {
  return Date.now().toString(36);
}
