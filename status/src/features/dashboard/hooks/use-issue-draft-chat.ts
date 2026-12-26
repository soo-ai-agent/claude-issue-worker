import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { useDraftEditor } from "@/features/dashboard/hooks/use-draft-editor";
import { useGetDraftThread } from "@/features/dashboard/hooks/use-get-draft-thread";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { useSendDraftMessage } from "@/features/dashboard/hooks/use-send-draft-message";
import type { DraftConversationView } from "@/features/dashboard/types/draft-conversation-view";
import type { DraftEditorView } from "@/features/dashboard/types/draft-editor-view";
import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import { findUnfinishedDraftRun, isAnsweringDraft, isStoppedDraftTurn, getRunsWithoutReply } from "@/features/dashboard/utils/draft-run";
import { isOldWorkflowError } from "@/features/dashboard/utils/draft-send-error";
import { addCurrentDraft } from "@/features/dashboard/utils/issue-draft";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Message } from "@/types/message";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";

interface SentPrompt {
  readonly prompt: string;
  readonly turnCount: number;
  readonly lostRunCount: number;
}

export interface IssueDraftChatView {
  readonly conversation: DraftConversationView;
  readonly editor: DraftEditorView;
}

export function useIssueDraftChat(threadId: string, isThreadInUrl: boolean, onStarted: () => void): IssueDraftChatView {
  const [message, setMessage] = useState<string>("");
  const [waiting, setWaiting] = useState<SentPrompt | null>(null);
  const isWaiting: boolean = waiting !== null;

  const sending: UseMutationResult<void, Error, Message> = useSendDraftMessage();
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const shouldLoadThread: boolean = isThreadInUrl || sending.isSuccess || isWaiting;
  const threadQuery: UseQueryResult<Thread | null, Error> = useGetDraftThread(threadId, shouldLoadThread, isWaiting);

  const turns: readonly Turn[] = threadQuery.data?.turns ?? [];
  const runs: readonly WorkflowRun[] = runsQuery.data ?? [];
  const now: number = Date.now();
  const lostRuns: WorkflowRun[] = getRunsWithoutReply(runs, threadId, turns, now);
  // 그리는 중에 앞 값과 견줘 바꾼다 https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (waiting !== null && (turns.length > waiting.turnCount || lostRuns.length > waiting.lostRunCount)) {
    setWaiting(null);
  }

  const queuedRun: WorkflowRun | null = isWaiting ? null : findUnfinishedDraftRun(runs, threadId);
  const isBusy: boolean = isWaiting || queuedRun !== null || isAnsweringDraft(turns, runs, now);
  const canSend: boolean = message.trim() !== "" && !isBusy && !sending.isPending;
  const isLoadingThread: boolean = isThreadInUrl && threadQuery.isPending;
  const hasMessages: boolean = turns.length > 0 || isWaiting || queuedRun !== null || lostRuns.length > 0;
  const editor: DraftEditorView = useDraftEditor(threadId, turns, isBusy);

  function send(): void {
    if (!canSend) {
      return;
    }
    const prompt: string = message.trim();
    setWaiting({ prompt: prompt, turnCount: turns.length, lostRunCount: lostRuns.length });
    setMessage("");
    if (!isThreadInUrl) {
      onStarted();
    }
    sending.mutate({
      workspace: { name: ISSUE_DRAFT_WORKSPACE, branch: `claude-draft/${threadId}`, folder: "" },
      threadId: threadId,
      prompt: addCurrentDraft(prompt, { title: editor.title, body: editor.body }),
      mode: "issue-draft",
    }, {
      onError: (): void => {
        setWaiting(null);
        setMessage(prompt);
      },
    });
  }

  return {
    conversation: {
      turnRows: turns.map((turn: Turn): DraftTurnRow => ({ turn: turn, isStopped: isStoppedDraftTurn(turn, runs, now) })),
      waitingPrompt: waiting?.prompt ?? null,
      isQueued: queuedRun !== null && turns.at(-1)?.state !== TurnState.RUNNING,
      runsWithoutReply: lostRuns,
      isEmpty: !hasMessages && !isLoadingThread,
      isBusy: isBusy,
      message: message,
      changeMessage: setMessage,
      canSend: canSend,
      send: send,
      sendError: sending.error,
      isOldWorkflow: sending.isError && isOldWorkflowError(sending.error),
      threadError: threadQuery.error,
    },
    editor: editor,
  };
}
