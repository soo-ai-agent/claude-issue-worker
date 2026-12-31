import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { ISSUE_DRAFT_WORKSPACE, REPOSITORY } from "@/config/dashboard";
import {
  LIVE_INTERVAL_MS,
  RELOAD_INTERVAL_MS,
  RUNNING_INTERVAL_MS,
} from "@/config/refresh-interval";
import { DraftConversation } from "@/features/dashboard/components/new-issue/draft-conversation";
import { DraftEditor } from "@/features/dashboard/components/new-issue/draft-editor";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { loadSavedDraft, saveDraft } from "@/features/dashboard/components/new-issue/saved-draft";
import { BodyMode } from "@/features/dashboard/types";
import {
  findDraftProgressText,
  findUnfinishedDraftRun,
  getRunsWithoutReply,
  isAnsweringDraft,
  isStoppedDraftTurn,
} from "@/features/dashboard/utils/draft-run";
import {
  RECOMMEND_REQUEST,
  addCurrentDraft,
  addIssueList,
  findLastDraft,
} from "@/features/dashboard/utils/issue-draft";
import { addUnsentText } from "@/features/dashboard/utils/unsent-text";
import type { PromptOptions } from "@/features/prompt/types";
import { addPromptOptions } from "@/features/prompt/utils/prompt-options";
import { getIssueDraftKey } from "@/features/editor/utils/drafts";
import {
  getThreadById,
  sendMessage,
  workspaceQueryKeys,
  workspaceRunsOptions,
} from "@/lib/github/workspace";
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

export function DraftChat({
  threadId,
  isThreadInUrl,
  isAskingRecommend,
  issueList,
  onStarted,
  onOpenThread,
  onStartThread,
}: DraftChatProps) {
  const [sentPrompt, setSentPrompt] = useState<SentPrompt | null>(null);
  const isWaiting = sentPrompt !== null;
  const queryClient = useQueryClient();
  const newDraftKey = getIssueDraftKey(REPOSITORY, null);
  const sending = useMutation({
    mutationFn: sendMessage,
    onMutate: takeNewDraftText,
    onError: restoreNewDraftText,
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
  // 보내지 못한 대화는 GitHub 에 없어 다시 열 수 없다. 그 글은 새 대화의 글로 남긴다
  const isStarted = isThreadInUrl || sending.isSuccess;
  const draftKey = isStarted ? getIssueDraftKey(REPOSITORY, threadId) : newDraftKey;
  const isDraftKeyUnknown = !isStarted && sending.isPending;
  const [savedDraft] = useState(() => loadSavedDraft(draftKey));
  const [message, setMessage] = useState(
    isAskingRecommend ? addRecommendRequest(savedDraft.message) : savedDraft.message,
  );
  const [title, setTitle] = useState(savedDraft.title);
  const [body, setBody] = useState(savedDraft.body);
  const [bodyMode, setBodyMode] = useState(BodyMode.PREVIEW);
  const [draftRunId, setDraftRunId] = useState(savedDraft.runId);
  const isSavingStoppedRef = useRef(false);

  const runsQuery = useQuery({
    ...workspaceRunsOptions(),
    refetchInterval: (query) => {
      const unfinishedRun = findUnfinishedDraftRun(query.state.data ?? [], threadId);
      return isWaiting || unfinishedRun !== null ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS;
    },
  });
  const runs = runsQuery.data ?? [];
  const threadQuery = useQuery({
    queryKey: workspaceQueryKeys.thread(ISSUE_DRAFT_WORKSPACE, threadId),
    queryFn: () => getThreadById(ISSUE_DRAFT_WORKSPACE, threadId),
    enabled: isThreadInUrl || isWaiting || sending.isSuccess,
    refetchInterval: (query) => {
      const isAnswering = isAnsweringDraft(query.state.data?.turns ?? [], runs, Date.now());
      const hasRun = findUnfinishedDraftRun(runs, threadId) !== null;
      return isWaiting || hasRun || isAnswering ? LIVE_INTERVAL_MS : RELOAD_INTERVAL_MS;
    },
  });
  const turns = threadQuery.data?.turns ?? [];
  // 조회한 내용이 같아도 이 값은 바뀌어, 답 없이 끝난 차례를 다시 살핀다
  const now = Math.max(threadQuery.dataUpdatedAt, runsQuery.dataUpdatedAt);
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

  const hasOwnTitle = title !== (received?.draft.title ?? "");
  const hasOwnBody = body !== (received?.draft.body ?? "");
  // 넣어 준 추천 요청 글을 저장하면 다음 새 대화에 되살아난다
  const ownMessage = message === RECOMMEND_REQUEST ? "" : message;
  const hasOwnText = ownMessage !== "" || hasOwnTitle || hasOwnBody;
  useEffect(() => {
    if (isSavingStoppedRef.current || isDraftKeyUnknown) {
      return;
    }
    const ownDraft = { message: ownMessage, title, body, runId: draftRunId };
    saveDraft(draftKey, hasOwnText ? ownDraft : null);
  }, [draftKey, isDraftKeyUnknown, hasOwnText, ownMessage, title, body, draftRunId]);

  const unfinishedRun = isWaiting ? null : findUnfinishedDraftRun(runs, threadId);
  const hasUnfinishedRun = unfinishedRun !== null;
  const isBusy = isWaiting || hasUnfinishedRun || isAnsweringDraft(turns, runs, now);
  // 대화를 읽기 전에는 Claude 가 이미 답하는 중인지 알 수 없어 단계를 적지 않는다
  const isThreadUnknown = isThreadInUrl && threadQuery.data === undefined;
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
  const canSend = message.trim() !== "" && !isBusy && !sending.isPending;
  const isLoadingThread = isThreadInUrl && threadQuery.isPending;
  const hasMessages =
    turns.length > 0 ||
    isWaiting ||
    hasUnfinishedRun ||
    lostRuns.length > 0 ||
    progressText !== null;

  // 남겨 두면 보내는 사이에 연 새 대화에 되살아난다
  function takeNewDraftText(): string {
    if (isStarted) {
      return "";
    }
    const sentText = loadStoredText(newDraftKey);
    saveStoredText(newDraftKey, "");
    return sentText;
  }

  // 화면을 떠난 뒤에도 불린다. 그 사이 새로 쓴 글이 있으면 덮지 않는다
  function restoreNewDraftText(_error: Error, _variables: unknown, sentText: string | undefined) {
    if (sentText !== undefined && loadStoredText(newDraftKey) === "") {
      saveStoredText(newDraftKey, sentText);
    }
  }

  function addContext(prompt: string): string {
    // 뒤 차례에는 엔진이 앞선 대화를 다시 넣어 준다
    const firstTurnIssueList = turns.length === 0 ? issueList : "";
    const promptWithIssues = addIssueList(prompt, firstTurnIssueList);
    return addCurrentDraft(promptWithIssues, { title, body });
  }

  function send(options: PromptOptions) {
    const prompt = message.trim();
    setSentPrompt({ prompt, turnCount: turns.length, lostRunCount: lostRuns.length });
    setMessage("");
    sending.mutate(
      {
        threadId,
        prompt: addPromptOptions(addContext(prompt), options),
      },
      {
        // 화면을 떠난 뒤에는 불리지 않는다. 그때 주소를 바꾸면 보고 있는 다른 화면의 주소가 바뀐다
        onSuccess: () => {
          if (!isThreadInUrl) {
            onStarted();
          }
        },
        onError: () => {
          setSentPrompt(null);
          setMessage((typedText) => addUnsentText(typedText, prompt));
        },
      },
    );
  }

  // 맡긴 글이 다시 저장되어 새 대화에 되살아나면 같은 이슈를 또 만들 수 있다
  function removeSavedDraft() {
    isSavingStoppedRef.current = true;
    saveDraft(draftKey, null);
  }

  return (
    <div className={styles.layout}>
      <DraftConversation
        threadId={threadId}
        turnRows={turns.map((turn) => ({ turn, isStopped: isStoppedDraftTurn(turn, runs, now) }))}
        waitingPrompt={sentPrompt?.prompt ?? null}
        progressText={progressText}
        lostRuns={lostRuns}
        isEmpty={!hasMessages && !isLoadingThread}
        isBusy={isBusy}
        message={message}
        onChangeMessage={setMessage}
        onAskRecommend={() => setMessage(addRecommendRequest(message))}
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
  const ownText = message.trim();
  if (ownText === "") {
    return RECOMMEND_REQUEST;
  }
  if (ownText.startsWith(RECOMMEND_REQUEST)) {
    return message;
  }
  return `${RECOMMEND_REQUEST}\n${ownText}`;
}
