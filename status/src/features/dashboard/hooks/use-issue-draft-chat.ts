import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { useFileDraft } from "@/features/dashboard/hooks/use-file-draft";
import { useGetDraftThread } from "@/features/dashboard/hooks/use-get-draft-thread";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { useSendDraftMessage } from "@/features/dashboard/hooks/use-send-draft-message";
import { BodyMode } from "@/features/dashboard/types/body-mode";
import type { DraftConversationView } from "@/features/dashboard/types/draft-conversation-view";
import type { DraftEditorView } from "@/features/dashboard/types/draft-editor-view";
import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import { findUnfinishedDraftRun, isAnsweringDraft, isStoppedDraftTurn, getRunsWithoutReply } from "@/features/dashboard/utils/draft-run";
import { isOldWorkflowError } from "@/features/dashboard/utils/draft-send-error";
import { type IssueDraft, type ReceivedDraft, findLastDraft, addCurrentDraft } from "@/features/dashboard/utils/issue-draft";
import type { NewIssue } from "@/types/new-issue";
import type { Issue } from "@/types/github/issue";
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
  const [title, setTitle] = useState<string>("");
  const [body, setBody] = useState<string>("");
  const [appliedRunId, setAppliedRunId] = useState<number>(0);
  const [bodyMode, setBodyMode] = useState<BodyMode>(BodyMode.PREVIEW);

  const sending: UseMutationResult<void, Error, Message> = useSendDraftMessage();
  const creation: UseMutationResult<Issue, Error, NewIssue> = useFileDraft(threadId);
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const threadQuery: UseQueryResult<Thread | null, Error> = useGetDraftThread(threadId, isThreadInUrl || sending.isSuccess || waiting !== null, waiting !== null);

  const turns: readonly Turn[] = threadQuery.data?.turns ?? [];
  const runs: readonly WorkflowRun[] = runsQuery.data ?? [];
  const now: number = Date.now();
  const lostRuns: WorkflowRun[] = getRunsWithoutReply(runs, threadId, turns, now);
  // 그리는 중에 앞 값과 견줘 바꾼다 https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (waiting !== null && (turns.length > waiting.turnCount || lostRuns.length > waiting.lostRunCount)) {
    setWaiting(null);
  }
  const queuedRun: WorkflowRun | null = waiting === null ? findUnfinishedDraftRun(runs, threadId) : null;
  const isBusy: boolean = waiting !== null || queuedRun !== null || isAnsweringDraft(turns, runs, now);

  const received: ReceivedDraft | null = findLastDraft(turns);
  if (received !== null && received.runId !== appliedRunId) {
    setAppliedRunId(received.runId);
    setTitle(received.draft.title);
    setBody(received.draft.body);
    setBodyMode(BodyMode.PREVIEW);
  }
  const checklistCount: number = readChecklist(body).length;
  const canSend: boolean = message.trim() !== "" && !isBusy && !sending.isPending;

  function send(): void {
    if (!canSend) {
      return;
    }
    const prompt: string = message.trim();
    const draft: IssueDraft = { title: title, body: body };
    setWaiting({ prompt: prompt, turnCount: turns.length, lostRunCount: lostRuns.length });
    setMessage("");
    if (!isThreadInUrl) {
      onStarted();
    }
    sending.mutate({
      workspace: { name: ISSUE_DRAFT_WORKSPACE, branch: `claude-draft/${threadId}`, folder: "" },
      threadId: threadId,
      prompt: addCurrentDraft(prompt, draft),
      mode: "issue-draft",
    }, {
      onError: (): void => {
        setWaiting(null);
        setMessage(prompt);
      },
    });
  }

  function changeBody(value: string): void {
    setBody(value);
    setBodyMode(BodyMode.EDIT);
  }

  function createIssue(): void {
    creation.mutate({ title: title.trim(), body: body });
  }

  return {
    conversation: {
      turnRows: turns.map((turn: Turn): DraftTurnRow => ({ turn: turn, isStopped: isStoppedDraftTurn(turn, runs, now) })),
      waitingPrompt: waiting?.prompt ?? null,
      isQueued: queuedRun !== null && turns.at(-1)?.state !== TurnState.RUNNING,
      runsWithoutReply: lostRuns,
      isEmpty: turns.length === 0 && waiting === null && queuedRun === null && lostRuns.length === 0 && !(isThreadInUrl && threadQuery.isPending),
      isBusy: isBusy,
      message: message,
      changeMessage: setMessage,
      canSend: canSend,
      send: send,
      sendError: sending.error,
      isOldWorkflow: sending.isError && isOldWorkflowError(sending.error),
      threadError: threadQuery.error,
    },
    editor: {
      title: title,
      changeTitle: setTitle,
      body: body,
      changeBody: changeBody,
      bodyMode: body.trim() === "" ? BodyMode.EDIT : bodyMode,
      changeBodyMode: setBodyMode,
      isReady: title.trim() !== "" && checklistCount > 0,
      checklistCount: checklistCount,
      receivedAt: received?.receivedAt ?? null,
      isBusy: isBusy,
      isCreatingIssue: creation.isPending,
      createdIssue: creation.data ?? null,
      createError: creation.error,
      createIssue: createIssue,
    },
  };
}
