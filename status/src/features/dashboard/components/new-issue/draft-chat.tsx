import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { useMutation, useQuery, useQueryClient, type Query, type QueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useEffect, useRef, useState, type JSX, type RefObject } from "react";

import { ISSUE_DRAFT_WORKSPACE, REPOSITORY } from "@/config/dashboard";
import { LIVE_INTERVAL_MS, RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS } from "@/config/refresh-interval";
import { DraftConversation } from "@/features/dashboard/components/new-issue/draft-conversation";
import { DraftEditor } from "@/features/dashboard/components/new-issue/draft-editor";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { loadSavedDraft, saveDraft, type SavedDraft } from "@/features/dashboard/components/new-issue/saved-draft";
import { BodyMode } from "@/features/dashboard/types/body-mode";
import { findDraftProgressText, findUnfinishedDraftRun, getRunsWithoutReply, isAnsweringDraft, isStoppedDraftTurn } from "@/features/dashboard/utils/draft-run";
import { RECOMMEND_REQUEST, addCurrentDraft, addIssueList, findLastDraft, type ReceivedDraft } from "@/features/dashboard/utils/issue-draft";
import { addUnsentText } from "@/features/dashboard/utils/unsent-text";
import type { PromptOptions } from "@/features/prompt/types/prompt-options";
import { addPromptOptions } from "@/features/prompt/utils/prompt-options";
import { getIssueDraftKey } from "@/features/editor/utils/drafts";
import { getThreadById, sendMessage, workspaceQueryKeys, workspaceRunsOptions, type Message } from "@/lib/github/workspace";
import { loadStoredText, saveStoredText } from "@/lib/storage";

interface SentPrompt {
  prompt: string;
  turnCount: number;
  lostRunCount: number;
}

interface DraftChatProps {
  threadId: string;
  isThreadInUrl: boolean;
  isAskingRecommend: boolean;
  issueList: string;
  onStarted: () => void;
  onOpenThread: (threadId: string) => void;
  onStartThread: () => void;
}

export function DraftChat({ threadId, isThreadInUrl, isAskingRecommend, issueList, onStarted, onOpenThread, onStartThread }: DraftChatProps): JSX.Element {
  const [sentPrompt, setSentPrompt] = useState<SentPrompt | null>(null);
  const isWaiting: boolean = sentPrompt !== null;
  const queryClient: QueryClient = useQueryClient();
  const newDraftKey: string = getIssueDraftKey(REPOSITORY, null);
  const sending: UseMutationResult<void, Error, Message, string> = useMutation({
    mutationFn: sendMessage,
    onMutate: takeNewDraftText,
    onError: restoreNewDraftText,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
  // 보내지 못한 대화는 GitHub 에 없어 다시 열 수 없다. 그 글은 새 대화의 글로 남긴다
  const isStarted: boolean = isThreadInUrl || sending.isSuccess;
  const draftKey: string = isStarted ? getIssueDraftKey(REPOSITORY, threadId) : newDraftKey;
  const isDraftKeyUnknown: boolean = !isStarted && sending.isPending;
  const [savedDraft] = useState<SavedDraft>((): SavedDraft => loadSavedDraft(draftKey));
  const [message, setMessage] = useState<string>(isAskingRecommend ? addRecommendRequest(savedDraft.message) : savedDraft.message);
  const [title, setTitle] = useState<string>(savedDraft.title);
  const [body, setBody] = useState<string>(savedDraft.body);
  const [bodyMode, setBodyMode] = useState<BodyMode>(BodyMode.PREVIEW);
  const [draftRunId, setDraftRunId] = useState<number>(savedDraft.runId);
  const isSavingStoppedRef: RefObject<boolean> = useRef(false);

  const runsQuery: UseQueryResult<WorkflowRun[], Error> = useQuery({
    ...workspaceRunsOptions(),
    refetchInterval: (query: Query<WorkflowRun[], Error, WorkflowRun[], readonly ["workspace-runs"]>): number => {
      const unfinishedRun: WorkflowRun | null = findUnfinishedDraftRun(query.state.data ?? [], threadId);
      return isWaiting || unfinishedRun !== null ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS;
    },
  });
  const runs: WorkflowRun[] = runsQuery.data ?? [];
  const threadQuery: UseQueryResult<Thread | null, Error> = useQuery({
    queryKey: workspaceQueryKeys.thread(ISSUE_DRAFT_WORKSPACE, threadId),
    queryFn: (): Promise<Thread | null> => getThreadById(ISSUE_DRAFT_WORKSPACE, threadId),
    enabled: isThreadInUrl || isWaiting || sending.isSuccess,
    refetchInterval: (query: Query<Thread | null, Error, Thread | null, readonly ["workspace-thread", string, string]>): number => {
      const isAnswering: boolean = isAnsweringDraft(query.state.data?.turns ?? [], runs, Date.now());
      const hasRun: boolean = findUnfinishedDraftRun(runs, threadId) !== null;
      return isWaiting || hasRun || isAnswering ? LIVE_INTERVAL_MS : RELOAD_INTERVAL_MS;
    },
  });
  const turns: Turn[] = threadQuery.data?.turns ?? [];
  // 조회한 내용이 같아도 이 값은 바뀌어, 답 없이 끝난 차례를 다시 살핀다
  const now: number = Math.max(threadQuery.dataUpdatedAt, runsQuery.dataUpdatedAt);
  const lostRuns: WorkflowRun[] = getRunsWithoutReply(runs, threadId, turns, now);

  // 그리는 중에 앞 값과 견줘 바꾼다 https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (sentPrompt !== null) {
    const hasNewTurn: boolean = turns.length > sentPrompt.turnCount;
    const hasNewLostRun: boolean = lostRuns.length > sentPrompt.lostRunCount;
    if (hasNewTurn || hasNewLostRun) {
      setSentPrompt(null);
    }
  }
  const received: ReceivedDraft | null = findLastDraft(turns);
  if (received !== null && received.runId !== draftRunId) {
    setDraftRunId(received.runId);
    setTitle(received.draft.title);
    setBody(received.draft.body);
    setBodyMode(BodyMode.PREVIEW);
  }

  const hasOwnTitle: boolean = title !== (received?.draft.title ?? "");
  const hasOwnBody: boolean = body !== (received?.draft.body ?? "");
  // 넣어 준 추천 요청 글을 저장하면 다음 새 대화에 되살아난다
  const ownMessage: string = message === RECOMMEND_REQUEST ? "" : message;
  const hasOwnText: boolean = ownMessage !== "" || hasOwnTitle || hasOwnBody;
  useEffect((): void => {
    if (isSavingStoppedRef.current || isDraftKeyUnknown) {
      return;
    }
    const ownDraft = { message: ownMessage, title, body, runId: draftRunId };
    saveDraft(draftKey, hasOwnText ? ownDraft : null);
  }, [draftKey, isDraftKeyUnknown, hasOwnText, ownMessage, title, body, draftRunId]);

  const unfinishedRun: WorkflowRun | null = isWaiting ? null : findUnfinishedDraftRun(runs, threadId);
  const hasUnfinishedRun: boolean = unfinishedRun !== null;
  const isBusy: boolean = isWaiting || hasUnfinishedRun || isAnsweringDraft(turns, runs, now);
  // 대화를 읽기 전에는 Claude 가 이미 답하는 중인지 알 수 없어 단계를 적지 않는다
  const isThreadUnknown: boolean = isThreadInUrl && threadQuery.data === undefined;
  let progressText: string | null = null;
  if (!isThreadUnknown) {
    progressText = findDraftProgressText({
      threadId,
      runs,
      turns,
      now,
      isSending: sending.isPending,
      isWaiting,
    });
  }
  const canSend: boolean = message.trim() !== "" && !isBusy && !sending.isPending;
  const isLoadingThread: boolean = isThreadInUrl && threadQuery.isPending;
  const hasMessages: boolean = turns.length > 0 || isWaiting || hasUnfinishedRun || lostRuns.length > 0 || progressText !== null;

  // 남겨 두면 보내는 사이에 연 새 대화에 되살아난다
  function takeNewDraftText(): string {
    if (isStarted) {
      return "";
    }
    const sentText: string = loadStoredText(newDraftKey);
    saveStoredText(newDraftKey, "");
    return sentText;
  }

  // 화면을 떠난 뒤에도 불린다. 그 사이 새로 쓴 글이 있으면 덮지 않는다
  function restoreNewDraftText(_error: Error, _variables: unknown, sentText: string | undefined): void {
    if (sentText !== undefined && loadStoredText(newDraftKey) === "") {
      saveStoredText(newDraftKey, sentText);
    }
  }

  function addContext(prompt: string): string {
    // 뒤 차례에는 엔진이 앞선 대화를 다시 넣어 준다
    const firstTurnIssueList: string = turns.length === 0 ? issueList : "";
    const promptWithIssues: string = addIssueList(prompt, firstTurnIssueList);
    return addCurrentDraft(promptWithIssues, { title, body });
  }

  function send(options: PromptOptions): void {
    const prompt: string = message.trim();
    setSentPrompt({ prompt, turnCount: turns.length, lostRunCount: lostRuns.length });
    setMessage("");
    sending.mutate(
      {
        threadId,
        prompt: addPromptOptions(addContext(prompt), options),
      },
      {
        // 화면을 떠난 뒤에는 불리지 않는다. 그때 주소를 바꾸면 보고 있는 다른 화면의 주소가 바뀐다
        onSuccess: (): void => {
          if (!isThreadInUrl) {
            onStarted();
          }
        },
        onError: (): void => {
          setSentPrompt(null);
          setMessage((typedText: string): string => addUnsentText(typedText, prompt));
        },
      },
    );
  }

  // 맡긴 글이 다시 저장되어 새 대화에 되살아나면 같은 이슈를 또 만들 수 있다
  function removeSavedDraft(): void {
    isSavingStoppedRef.current = true;
    saveDraft(draftKey, null);
  }

  return (
    <div className={styles.layout}>
      <DraftConversation
        threadId={threadId}
        turnRows={turns.map((turn: Turn) => ({ turn, isStopped: isStoppedDraftTurn(turn, runs, now) }))}
        waitingPrompt={sentPrompt?.prompt ?? null}
        progressText={progressText}
        lostRuns={lostRuns}
        isEmpty={!hasMessages && !isLoadingThread}
        isBusy={isBusy}
        message={message}
        onChangeMessage={setMessage}
        onAskRecommend={(): void => setMessage(addRecommendRequest(message))}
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
        isLoading={isLoadingThread}
        isBusy={isBusy}
        onRemoveSavedDraft={removeSavedDraft}
      />
    </div>
  );
}

function addRecommendRequest(message: string): string {
  const ownText: string = message.trim();
  if (ownText === "") {
    return RECOMMEND_REQUEST;
  }
  if (ownText.startsWith(RECOMMEND_REQUEST)) {
    return message;
  }
  return `${RECOMMEND_REQUEST}\n${ownText}`;
}
