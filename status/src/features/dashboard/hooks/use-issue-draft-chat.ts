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

// 보낸 말과, 보낼 때의 차례 수와 잃은 실행 수. 어느 쪽이든 늘면 기다림을 끝낸다
interface Waiting {
  readonly prompt: string;
  readonly turns: number;
  readonly lost: number;
}

export interface IssueDraftChatView {
  readonly conversation: DraftConversationView;
  readonly editor: DraftEditorView;
}

/**
 * 대화로 이슈 초안을 다듬고 이슈로 맡기는 화면이 그릴 값입니다. 보낼 말에 지금 초안을 붙이고, 답에 담긴 초안을 오른쪽 칸에 넣어요.
 *
 * @param isSaved - 주소에 있던 대화인지. 그러면 처음부터 기록을 읽어요.
 * @param onStarted - 새 대화의 첫 말을 보낼 때 부릅니다.
 */
export function useIssueDraftChat(threadId: string, isSaved: boolean, onStarted: () => void): IssueDraftChatView {
  const [message, setMessage] = useState<string>("");
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  // 사람이 직접 고칠 수 있게 초안은 입력 칸의 값으로 둔다. 새 초안이 오면 덮어쓴다
  const [title, setTitle] = useState<string>("");
  const [body, setBody] = useState<string>("");
  const [appliedRun, setAppliedRun] = useState<number>(0);
  const [bodyMode, setBodyMode] = useState<BodyMode>(BodyMode.PREVIEW);

  const sending: UseMutationResult<void, Error, Message> = useSendDraftMessage();
  const filing: UseMutationResult<Issue, Error, NewIssue> = useFileDraft(threadId);
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const threadQuery: UseQueryResult<Thread | null, Error> = useGetDraftThread(threadId, isSaved || sending.isSuccess || waiting !== null, waiting !== null);

  // 실행 목록과 기록은 새 대화에서는 없을 수 있어, 읽지 못한 동안에는 빈 대화로 그린다
  const turns: readonly Turn[] = threadQuery.data?.turns ?? [];
  const runs: readonly WorkflowRun[] = runsQuery.data ?? [];
  const now: number = Date.now();
  const lostRuns: WorkflowRun[] = lostDraftRuns(runs, threadId, turns, now);
  // 답이 왔으면 기다림을 끝낸다. 그리는 중에 알아채 바로 바꾼다(앞의 값과 견줘 상태를 맞추는 React 의 방식)
  if (waiting !== null && (turns.length > waiting.turns || lostRuns.length > waiting.lost)) {
    setWaiting(null);
  }
  // 화면을 떠났다 오면 waiting 은 사라진다. 실행이 아직 첫 차례를 남기지 않았어도 실행 목록으로 바쁨을 안다
  const queued: WorkflowRun | null = waiting === null ? busyDraftRun(runs, threadId) : null;
  const isBusy: boolean = waiting !== null || queued !== null || isAnsweringDraft(turns, runs, now);

  // 새 초안이 담긴 차례가 오면 오른쪽 칸을 그 초안으로 바꾼다
  const received: ReceivedDraft | null = lastDraftOfTurns(turns);
  if (received !== null && received.run !== appliedRun) {
    setAppliedRun(received.run);
    setTitle(received.draft.title);
    setBody(received.draft.body);
    // 새 초안은 그려서 먼저 보여 준다. 고칠 곳이 있으면 직접 고치기로 바꾼다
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
      // 보내지 못했으면 적은 말을 되돌려 준다
      onError: (): void => {
        setWaiting(null);
        setMessage(prompt);
      },
    });
  }

  // 사람이 본문을 고치면 그 자리에서 이어 쓰도록 직접 고치기로 둔다. Claude 의 새 초안은 위에서 다시 미리 보기로 바꾼다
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
      // 주소로 연 대화는 기록을 읽는 동안 빈 화면을 보이지 않는다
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
      // 본문이 비면 그려 볼 것이 없으니 바로 쓸 수 있게 한다. 사람이 쓰기 시작하면 EDIT 로 바꿔, 첫 글자에 편집기가 사라지지 않게 한다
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
