import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";

import { ApiError } from "@/api/common/api-error";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import { TurnItem } from "@/features/workspace/components/turn-item";
import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import { useSendMessage } from "@/features/workspace/hooks/use-send-message";
import { useStopRun } from "@/features/workspace/hooks/use-stop-run";
import type { Message, Thread, Turn, Workspace } from "@/features/workspace/types/workspace";
import {
  busyRun, isStoppedTurn, lostRuns, newThreadId,
} from "@/features/workspace/utils/workspace";
import type { WorkflowRun } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/workspace/chat.module.css";
import noticeStyles from "@styles/components/query/query-notice.module.css";

// 보낸 뒤 실행이 목록에 뜰 때까지 보내기를 막는다. 실행이 뜨지 않고 끝나도 이만큼 지나면 다시 보낼 수 있다
const SEND_WAIT_MS: number = 60 * 1000;

function lastTime(thread: Thread): string {
  return thread.turns.length === 0 ? "" : thread.turns[thread.turns.length - 1].at;
}

interface ComposerProps {
  readonly workspace: Workspace;
  readonly threadId: string;
  readonly busy: WorkflowRun | null;
  // 보냈지만 실행이 아직 목록에 뜨지 않았다
  readonly isWaitingForRun: boolean;
  readonly onSent: () => void;
}

function StopButton({ run }: { run: WorkflowRun }): JSX.Element {
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const stop: UseMutationResult<void, Error, number> = useStopRun();
  return (
    <>
      <button type="button" onClick={(): void => setIsAsking(true)}>멈추기</button>
      {stop.isError ? <QueryErrorNotice error={stop.error} /> : null}
      {isAsking
        ? (
          <ConfirmDialog
            title="실행을 멈출까요?"
            confirmLabel="멈추기"
            isPending={stop.isPending}
            onConfirm={(): void => stop.mutate(run.id, { onSettled: (): void => setIsAsking(false) })}
            onClose={(): void => setIsAsking(false)}
          >
            <p>Actions 실행을 취소해요. 이번 차례에 Claude 가 만든 커밋은 끝에 한꺼번에 올리므로 지금 멈추면 브랜치에 남지 않고, 이번 답도 받지 못해요.</p>
          </ConfirmDialog>
        )
        : null}
    </>
  );
}

function SendError({ error }: { error: Error }): JSX.Element {
  // 띄울 워크플로가 없으면 토큰이 아니라 설치를 안내한다
  if (error instanceof ApiError && error.status === 404) {
    return (
      <p className={noticeStyles.error} role="alert">
        작업 저장소 기본 브랜치에 .github/workflows/claude-workspace.yml 이 없어요.
        엔진의 template/.github/workflows/claude-workspace.yml 을 복사해 주세요.
      </p>
    );
  }
  return <QueryErrorNotice error={error} />;
}

function Composer({ workspace, threadId, busy, isWaitingForRun, onSent }: ComposerProps): JSX.Element {
  const [prompt, setPrompt] = useState<string>("");
  const send: UseMutationResult<void, Error, Message> = useSendMessage();

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    send.mutate({ workspace: workspace, threadId: threadId, prompt: prompt.trim() }, {
      onSuccess: (): void => {
        setPrompt("");
        onSent();
      },
    });
  }

  return (
    <form className={styles.composer} onSubmit={submit}>
      <label className="sr-only" htmlFor="workspace-prompt">요청</label>
      <textarea
        id="workspace-prompt"
        required
        rows={3}
        placeholder="무엇을 할까요? 예: README 에 설치 방법을 적어 줘"
        value={prompt}
        onChange={(event): void => setPrompt(event.target.value)}
      />
      <div className={styles.composerFoot}>
        <span className={styles.hint}>
          {busy !== null
            ? <>이 작업 공간의 실행이 끝나야 보낼 수 있어요. <a href={busy.html_url}>실행 보기</a></>
            : isWaitingForRun
              ? "보냈어요. 실행이 시작되기를 기다려요."
              : "보내면 Actions 에서 Claude 가 돌아요. 한 번에 몇 분 걸려요."}
        </span>
        {busy === null ? null : <StopButton run={busy} />}
        <button type="submit" data-variant="primary" disabled={busy !== null || isWaitingForRun || send.isPending}>보내기</button>
      </div>
      {send.isError ? <SendError error={send.error} /> : null}
    </form>
  );
}

export function WorkspaceChatRoute(): JSX.Element {
  const workspace: Workspace = useOutletContext<Workspace>();
  const [searchParams, setSearchParams] = useSearchParams();
  // 주소에 대화가 없을 때 새 대화 id 가 그릴 때마다 바뀌지 않게 한 번만 만든다
  const [freshThreadId] = useState<string>(() => newThreadId(Date.now()));
  // 보내기 API 는 실행이 생기기 전에 돌아오므로, 실행이 목록에 뜰 때까지 보낸 대화를 기억해 두 번 보내지 않게 한다
  const [sentThreadId, setSentThreadId] = useState<string | null>(null);
  useEffect(() => {
    if (sentThreadId === null) {
      return;
    }
    const timer: number = window.setTimeout((): void => setSentThreadId(null), SEND_WAIT_MS);
    return (): void => window.clearTimeout(timer);
  }, [sentThreadId]);
  const threadsQuery: UseQueryResult<readonly Thread[], Error> = useGetThreads(workspace.name);
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  if (threadsQuery.isPending || runsQuery.isPending) {
    return <QueryLoading />;
  }
  if (threadsQuery.isLoadingError) {
    return <QueryErrorNotice error={threadsQuery.error} />;
  }
  if (runsQuery.isLoadingError) {
    return <QueryErrorNotice error={runsQuery.error} />;
  }

  const threads: Thread[] = [...threadsQuery.data].sort((left: Thread, right: Thread) => lastTime(right).localeCompare(lastTime(left)));
  const threadId: string = searchParams.get("thread") ?? threads[0]?.id ?? freshThreadId;
  const thread: Thread | undefined = threads.find((found: Thread) => found.id === threadId);
  const busy: WorkflowRun | null = busyRun(runsQuery.data, workspace.name);
  if (busy !== null && sentThreadId !== null) {
    setSentThreadId(null);
  }
  const isWaitingForRun: boolean = busy === null && sentThreadId !== null;
  const turns: readonly Turn[] = thread?.turns ?? [];
  const now: number = Date.now();
  const lost: WorkflowRun[] = lostRuns(runsQuery.data, workspace.name, threadId, turns);
  const isQueuedHere: boolean = (isWaitingForRun && sentThreadId === threadId)
    || (busy !== null && busy.display_title.endsWith(`/${threadId}`) && !turns.some((turn: Turn) => turn.run === busy.id));

  return (
    <div className={styles.columns}>
      <aside className={styles.threads}>
        <button type="button" onClick={(): void => setSearchParams({ thread: newThreadId(Date.now()) })}>새 대화 시작</button>
        <h3 className={styles.threadsTitle}>지난 대화 <span className={styles.threadCount}>{threads.length}개</span></h3>
        {threads.length === 0
          ? <EmptyState compact title="아직 나눈 대화가 없어요." description="오른쪽 아래 칸에 첫 요청을 적어 보세요." />
          : null}
        <ul className={styles.threadList}>
          {threads.map((item: Thread) => (
            <li key={item.id}>
              <button
                type="button"
                className={styles.threadButton}
                aria-current={item.id === threadId ? "true" : undefined}
                onClick={(): void => setSearchParams({ thread: item.id })}
              >
                <span className={styles.threadTitle} title={item.title}>{item.title}</span>
                {lastTime(item) === ""
                  ? null
                  : <time className={styles.threadTime} dateTime={lastTime(item)} title={fullTimeText(lastTime(item))}>{shortTimeText(lastTime(item))}</time>}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section className={styles.conversation} aria-label="대화">
        <RefetchFailure isRefetchError={threadsQuery.isRefetchError} />
        {thread === undefined && !isQueuedHere && lost.length === 0
          ? (
            <EmptyState
              title="새 대화예요."
              description={<>아래 칸에 할 일을 적어 보내 주세요. Claude 가 <code>{workspace.branch}</code> 브랜치에서 일하고, 끝나면 답과 커밋이 여기에 보여요.</>}
            />
          )
          : null}
        {turns.length === 0
          ? null
          : (
            <ol className={styles.turns}>
              {turns.map((turn: Turn) => (
                <TurnItem
                  key={turn.run}
                  turn={turn}
                  workspaceName={workspace.name}
                  threadId={threadId}
                  isStopped={isStoppedTurn(turn, runsQuery.data, now)}
                />
              ))}
            </ol>
          )}
        {/* 역할이 첫 기록을 남기기 전에 멈추면 대화 파일에 흔적이 없어 실행으로 보여 준다 */}
        {lost.map((run: WorkflowRun) => {
          const status: RunStatus = statusOfRun(run);
          return (
            <p key={run.id} className={styles.empty}>
              보낸 요청 하나가 대화를 남기지 못하고 끝났어요 ({status.label}). <a href={run.html_url}>실행 보기</a>
            </p>
          );
        })}
        {isQueuedHere ? <p className={styles.empty}>보냈어요. 실행이 시작되면 요청이 여기에 보여요.</p> : null}
        <Composer
          workspace={workspace}
          threadId={threadId}
          busy={busy}
          isWaitingForRun={isWaitingForRun}
          onSent={(): void => {
            setSentThreadId(threadId);
            setSearchParams({ thread: threadId });
          }}
        />
      </section>
    </div>
  );
}
