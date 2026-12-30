import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { ISSUE_DRAFT_WORKSPACE, REPOSITORY } from "@/config/dashboard";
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
import {
  RECOMMEND_REQUEST,
  addCurrentDraft,
  addIssueList,
  findLastDraft,
} from "@/features/dashboard/utils/issue-draft";
import type { PromptOptions } from "@/features/prompt/types";
import { addPromptOptions } from "@/features/prompt/utils/prompt-options";
import { getIssueDraftKey } from "@/features/editor/utils/drafts";
import {
  fetchThreadById,
  sendMessage,
  workspaceQueryKeys,
  workspaceRunsOptions,
} from "@/lib/github/workspace";
import { loadStoredText, saveStoredText } from "@/lib/storage";
import { TurnState } from "@/types/shared";

interface SentPrompt {
  prompt: string;
  turnCount: number;
  lostRunCount: number;
}

interface SavedDraft {
  message: string;
  title: string;
  body: string;
  runId: number;
}

const NO_SAVED_DRAFT: SavedDraft = { message: "", title: "", body: "", runId: 0 };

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
    // 남겨 두면 보내는 사이에 연 새 대화에 되살아난다
    onMutate: () => {
      if (isStarted) {
        return "";
      }
      const sentText = loadStoredText(newDraftKey);
      saveStoredText(newDraftKey, "");
      return sentText;
    },
    // 화면을 떠난 뒤에도 불린다. 그 사이 새로 쓴 글이 있으면 덮지 않는다
    onError: (_error, _variables, sentText) => {
      if (sentText !== undefined && loadStoredText(newDraftKey) === "") {
        saveStoredText(newDraftKey, sentText);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
  // 보내지 못한 대화는 GitHub 에 없어 다시 열 수 없다. 그 글은 새 대화의 글로 남긴다
  const isStarted = isThreadInUrl || sending.isSuccess;
  const draftKey = isStarted ? getIssueDraftKey(REPOSITORY, threadId) : newDraftKey;
  // 보내기가 끝나야 이 글이 어느 쪽 대화의 글인지 안다
  const isSendingFirst = !isStarted && sending.isPending;
  const [savedDraft] = useState(() => loadSavedDraft(draftKey));
  const [message, setMessage] = useState(
    isAskingRecommend ? addRecommendRequest(savedDraft.message) : savedDraft.message,
  );
  const [title, setTitle] = useState(savedDraft.title);
  const [body, setBody] = useState(savedDraft.body);
  const [bodyMode, setBodyMode] = useState(BodyMode.PREVIEW);
  const [draftRunId, setDraftRunId] = useState(savedDraft.runId);
  const isSavingStoppedRef = useRef(false);

  const runsQuery = useQuery(workspaceRunsOptions());
  const runs = runsQuery.data ?? [];
  const threadQuery = useQuery({
    queryKey: workspaceQueryKeys.thread(ISSUE_DRAFT_WORKSPACE, threadId),
    queryFn: () => fetchThreadById(ISSUE_DRAFT_WORKSPACE, threadId),
    enabled: isThreadInUrl || isWaiting || sending.isSuccess,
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

  const hasOwnTitle = title !== (received?.draft.title ?? "");
  const hasOwnBody = body !== (received?.draft.body ?? "");
  // 넣어 준 추천 요청 글을 저장하면 다음 새 대화에 되살아난다
  const ownMessage = message === RECOMMEND_REQUEST ? "" : message;
  const hasOwnText = ownMessage !== "" || hasOwnTitle || hasOwnBody;
  useEffect(() => {
    if (isSavingStoppedRef.current || isSendingFirst) {
      return;
    }
    const ownDraft = { message: ownMessage, title, body, runId: draftRunId };
    saveDraft(draftKey, hasOwnText ? ownDraft : null);
  }, [draftKey, isSendingFirst, hasOwnText, ownMessage, title, body, draftRunId]);

  const unfinishedRun = isWaiting ? null : findUnfinishedDraftRun(runs, threadId);
  const hasUnfinishedRun = unfinishedRun !== null;
  const isBusy = isWaiting || hasUnfinishedRun || isAnsweringDraft(turns, runs, now);
  const canSend = message.trim() !== "" && !isBusy && !sending.isPending;
  const isLoadingThread = isThreadInUrl && threadQuery.isPending;
  const hasMessages = turns.length > 0 || isWaiting || hasUnfinishedRun || lostRuns.length > 0;

  function send(options: PromptOptions) {
    const prompt = message.trim();
    // 뒤 차례에는 엔진이 앞선 대화를 다시 넣어 준다
    const firstTurnIssueList = turns.length === 0 ? issueList : "";
    const promptWithIssues = addIssueList(prompt, firstTurnIssueList);
    const promptWithDraft = addCurrentDraft(promptWithIssues, { title, body });
    setSentPrompt({ prompt, turnCount: turns.length, lostRunCount: lostRuns.length });
    setMessage("");
    sending.mutate(
      {
        workspace: { name: ISSUE_DRAFT_WORKSPACE, branch: `claude-draft/${threadId}`, folder: "" },
        threadId,
        prompt: addPromptOptions(promptWithDraft, options),
        mode: "issue-draft",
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
          setMessage(prompt);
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
        isQueued={hasUnfinishedRun && turns.at(-1)?.state !== TurnState.RUNNING}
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

function loadSavedDraft(key: string): SavedDraft {
  let saved: unknown;
  try {
    saved = JSON.parse(loadStoredText(key) || "null");
  } catch {
    return NO_SAVED_DRAFT;
  }
  return isSavedDraft(saved) ? saved : NO_SAVED_DRAFT;
}

function isSavedDraft(value: unknown): value is SavedDraft {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const hasMessage = "message" in value && typeof value.message === "string";
  const hasTitle = "title" in value && typeof value.title === "string";
  const hasBody = "body" in value && typeof value.body === "string";
  const hasRunId = "runId" in value && typeof value.runId === "number";
  return hasMessage && hasTitle && hasBody && hasRunId;
}

function saveDraft(key: string, draft: SavedDraft | null) {
  saveStoredText(key, draft === null ? "" : JSON.stringify(draft));
}
