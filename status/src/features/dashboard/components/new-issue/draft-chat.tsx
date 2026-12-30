// 대화 하나의 두 칸. 왼쪽에서 Claude 와 이야기하고, 오른쪽에서 그 결과인 이슈 초안을 다듬는다
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { LIVE_INTERVAL_MS, RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { DraftConversation } from "@/features/dashboard/components/new-issue/draft-conversation";
import { DraftEditor } from "@/features/dashboard/components/new-issue/draft-editor";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { BodyMode } from "@/features/dashboard/types";
import {
  findUnfinishedDraftRun,
  getRunsWithoutReply,
  isAnsweringDraft,
  isStoppedDraftTurn,
} from "@/features/dashboard/utils/draft-run";
import { addCurrentDraft, findLastDraft } from "@/features/dashboard/utils/issue-draft";
import {
  fetchThreadById,
  sendMessage,
  workspaceQueryKeys,
  workspaceRunsOptions,
} from "@/lib/github/workspace";
import { TurnState } from "@/types/shared";

// 보냈지만 아직 대화 기록에 나타나지 않은 말. 두 수는 보낼 때의 수라, 하나라도 늘면 결과가 온 것이다
interface SentPrompt {
  prompt: string;
  turnCount: number;
  lostRunCount: number;
}

interface DraftChatProps {
  threadId: string;
  isThreadInUrl: boolean;
  onStarted: () => void;
  onOpenThread: (threadId: string) => void;
  onStartThread: () => void;
}

export function DraftChat({
  threadId,
  isThreadInUrl,
  onStarted,
  onOpenThread,
  onStartThread,
}: DraftChatProps) {
  const [message, setMessage] = useState("");
  const [sentPrompt, setSentPrompt] = useState<SentPrompt | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [bodyMode, setBodyMode] = useState(BodyMode.PREVIEW);
  // 지금 초안을 어느 실행의 답에서 받았나
  const [draftRunId, setDraftRunId] = useState(0);
  const isWaiting = sentPrompt !== null;

  const queryClient = useQueryClient();
  const sending = useMutation({
    mutationFn: sendMessage,
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
  const runsQuery = useQuery(workspaceRunsOptions());
  const runs = runsQuery.data ?? [];
  const threadQuery = useQuery({
    queryKey: workspaceQueryKeys.thread(ISSUE_DRAFT_WORKSPACE, threadId),
    queryFn: () => fetchThreadById(ISSUE_DRAFT_WORKSPACE, threadId),
    // 한 마디도 보내지 않은 새 대화는 읽을 기록이 없다
    enabled: isThreadInUrl || isWaiting || sending.isSuccess,
    // 답을 기다릴 때는 더 자주 읽는다
    refetchInterval: (query) => {
      const isAnswering = isAnsweringDraft(query.state.data?.turns ?? [], runs, Date.now());
      return isWaiting || isAnswering ? LIVE_INTERVAL_MS : RELOAD_INTERVAL_MS;
    },
  });
  const turns = threadQuery.data?.turns ?? [];
  const now = Date.now();
  const lostRuns = getRunsWithoutReply(runs, threadId, turns, now);

  // 그리는 중에 앞 값과 견줘 바꾼다 https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (sentPrompt !== null) {
    const hasNewTurn = turns.length > sentPrompt.turnCount;
    const hasNewLostRun = lostRuns.length > sentPrompt.lostRunCount;
    if (hasNewTurn || hasNewLostRun) {
      setSentPrompt(null);
    }
  }
  const received = findLastDraft(turns);
  if (received !== null && received.runId !== draftRunId) {
    setDraftRunId(received.runId);
    setTitle(received.draft.title);
    setBody(received.draft.body);
    setBodyMode(BodyMode.PREVIEW);
  }

  // 기다리는 동안에는 방금 보낸 말의 실행이므로 따로 세지 않는다
  const unfinishedRun = isWaiting ? null : findUnfinishedDraftRun(runs, threadId);
  const hasUnfinishedRun = unfinishedRun !== null;
  const isBusy = isWaiting || hasUnfinishedRun || isAnsweringDraft(turns, runs, now);
  const canSend = message.trim() !== "" && !isBusy && !sending.isPending;
  const isLoadingThread = isThreadInUrl && threadQuery.isPending;
  const hasMessages = turns.length > 0 || isWaiting || hasUnfinishedRun || lostRuns.length > 0;

  function send() {
    const prompt = message.trim();
    setSentPrompt({ prompt, turnCount: turns.length, lostRunCount: lostRuns.length });
    setMessage("");
    if (!isThreadInUrl) {
      onStarted();
    }
    sending.mutate(
      {
        workspace: { name: ISSUE_DRAFT_WORKSPACE, branch: `claude-draft/${threadId}`, folder: "" },
        threadId,
        prompt: addCurrentDraft(prompt, { title, body }),
        mode: "issue-draft",
      },
      {
        // 보내지 못하면 쓰던 글을 입력 칸에 되돌려 준다
        onError: () => {
          setSentPrompt(null);
          setMessage(prompt);
        },
      },
    );
  }

  return (
    <div className={styles.layout}>
      <DraftConversation
        threadId={threadId}
        turnRows={turns.map((turn) => ({ turn, isStopped: isStoppedDraftTurn(turn, runs, now) }))}
        waitingPrompt={sentPrompt?.prompt ?? null}
        isQueued={hasUnfinishedRun && turns.at(-1)?.state !== TurnState.RUNNING}
        lostRuns={lostRuns}
        isEmpty={!hasMessages && !isLoadingThread}
        isBusy={isBusy}
        message={message}
        onChangeMessage={setMessage}
        canSend={canSend}
        onSend={send}
        sendError={sending.error}
        threadError={threadQuery.error}
        onOpenThread={onOpenThread}
        onStartThread={onStartThread}
      />
      <DraftEditor
        threadId={threadId}
        threadIssue={threadQuery.data?.issue ?? null}
        title={title}
        onChangeTitle={setTitle}
        body={body}
        onChangeBody={setBody}
        bodyMode={bodyMode}
        onChangeBodyMode={setBodyMode}
        receivedAt={received?.receivedAt ?? null}
        isBusy={isBusy}
      />
    </div>
  );
}
