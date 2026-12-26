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
import { doneChecklist } from "@/features/dashboard/utils/checklist";
import { busyDraftRun, isAnsweringDraft, isStoppedDraftTurn, lostDraftRuns } from "@/features/dashboard/utils/draft-run";
import { isOldWorkflowError } from "@/features/dashboard/utils/draft-send-error";
import { type IssueDraft, type ReceivedDraft, lastDraftOfTurns, withCurrentDraft } from "@/features/dashboard/utils/issue-draft";
import type { NewIssue } from "@/types/new-issue";
import type { Issue } from "@/types/github/issue";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Message } from "@/types/message";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";

interface Waiting {
  readonly prompt: string;
  readonly turns: number;
  readonly lost: number;
}

export interface IssueDraftChatView {
  readonly conversation: DraftConversationView;
  readonly editor: DraftEditorView;
}

export function useIssueDraftChat(threadId: string, isSaved: boolean, onStarted: () => void): IssueDraftChatView {
  const [message, setMessage] = useState<string>("");
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [title, setTitle] = useState<string>("");
  const [body, setBody] = useState<string>("");
  const [appliedRun, setAppliedRun] = useState<number>(0);
  const [bodyMode, setBodyMode] = useState<BodyMode>(BodyMode.PREVIEW);

  const sending: UseMutationResult<void, Error, Message> = useSendDraftMessage();
  const filing: UseMutationResult<Issue, Error, NewIssue> = useFileDraft(threadId);
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const threadQuery: UseQueryResult<Thread | null, Error> = useGetDraftThread(threadId, isSaved || sending.isSuccess || waiting !== null, waiting !== null);

  const turns: readonly Turn[] = threadQuery.data?.turns ?? [];
  const runs: readonly WorkflowRun[] = runsQuery.data ?? [];
  const now: number = Date.now();
  const lostRuns: WorkflowRun[] = lostDraftRuns(runs, threadId, turns, now);
  // 그리는 중에 앞 값과 견줘 바꾼다 https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (waiting !== null && (turns.length > waiting.turns || lostRuns.length > waiting.lost)) {
    setWaiting(null);
  }
  const queued: WorkflowRun | null = waiting === null ? busyDraftRun(runs, threadId) : null;
  const isBusy: boolean = waiting !== null || queued !== null || isAnsweringDraft(turns, runs, now);

  const received: ReceivedDraft | null = lastDraftOfTurns(turns);
  if (received !== null && received.run !== appliedRun) {
    setAppliedRun(received.run);
    setTitle(received.draft.title);
    setBody(received.draft.body);
    setBodyMode(BodyMode.PREVIEW);
  }
  const checklistCount: number = doneChecklist(body).length;
  const canSend: boolean = message.trim() !== "" && !isBusy && !sending.isPending;

  function send(): void {
    if (!canSend) {
      return;
    }
    const prompt: string = message.trim();
    const draft: IssueDraft = { title: title, body: body };
    setWaiting({ prompt: prompt, turns: turns.length, lost: lostRuns.length });
    setMessage("");
    if (!isSaved) {
      onStarted();
    }
    sending.mutate({
      workspace: { name: ISSUE_DRAFT_WORKSPACE, branch: `claude-draft/${threadId}`, folder: "" },
      threadId: threadId,
      prompt: withCurrentDraft(prompt, draft),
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

  function file(): void {
    filing.mutate({ title: title.trim(), body: body });
  }

  return {
    conversation: {
      turnRows: turns.map((turn: Turn): DraftTurnRow => ({ turn: turn, isStopped: isStoppedDraftTurn(turn, runs, now) })),
      waitingPrompt: waiting?.prompt ?? null,
      isQueued: queued !== null && turns.at(-1)?.state !== TurnState.RUNNING,
      lostRuns: lostRuns,
      isEmpty: turns.length === 0 && waiting === null && queued === null && lostRuns.length === 0 && !(isSaved && threadQuery.isPending),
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
      receivedAt: received?.at ?? null,
      isBusy: isBusy,
      isFiling: filing.isPending,
      filedIssue: filing.data ?? null,
      fileError: filing.error,
      file: file,
    },
  };
}
