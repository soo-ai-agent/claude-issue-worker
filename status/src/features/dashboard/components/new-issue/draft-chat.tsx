// 대화 하나의 두 칸. 왼쪽에서 Claude 와 이야기하고, 오른쪽에서 그 결과인 이슈 초안을 다듬는다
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

// 보냈지만 아직 대화 기록에 나타나지 않은 말. 두 수는 보낼 때의 수라, 하나라도 늘면 결과가 온 것이다
interface SentPrompt {
  prompt: string;
  turnCount: number;
  lostRunCount: number;
}

// 보내지 않은 말과 손으로 고친 초안. 화면을 떠났다 돌아와도 이어 쓰게 브라우저에 저장한다
interface SavedDraft {
  message: string;
  title: string;
  body: string;
  // 고친 초안을 어느 실행의 답에서 받았나. 받은 초안 없이 썼으면 0
  runId: number;
}

const NO_SAVED_DRAFT: SavedDraft = { message: "", title: "", body: "", runId: 0 };

interface DraftChatProps {
  threadId: string;
  isThreadInUrl: boolean;
  // 추천을 부탁하는 말을 입력 칸에 넣은 채로 여나
  isAskingRecommend: boolean;
  // 새 대화의 첫 말 뒤에 붙여 보낼 이슈 목록. 아직 읽지 못했으면 빈 글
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
    // 첫 말을 보내는 순간에 새 대화의 글을 비운다. 남겨 두면 보내는 사이에 연 새 대화에 되살아난다
    onMutate: () => {
      if (isStarted) {
        return "";
      }
      const sentText = loadStoredText(newDraftKey);
      saveStoredText(newDraftKey, "");
      return sentText;
    },
    // 화면을 떠난 뒤에도 불린다. 보내지 못한 글을 되돌려 두되, 그 사이 새로 쓴 글이 있으면 덮지 않는다
    onError: (_error, _variables, sentText) => {
      if (sentText !== undefined && loadStoredText(newDraftKey) === "") {
        saveStoredText(newDraftKey, sentText);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
  // 첫 말이 보내진 뒤에야 그 대화의 글로 저장한다. 보내지 못한 대화는 GitHub 에 없어 다시 열 길이 없다.
  // 보내지 못한 글은 새 대화의 글로 되돌려 「새 이슈」에 되살린다
  const isStarted = isThreadInUrl || sending.isSuccess;
  const draftKey = isStarted ? getIssueDraftKey(REPOSITORY, threadId) : newDraftKey;
  // 첫 말을 보내는 동안에는 저장을 쉰다. 보내기가 끝나야 이 글이 어느 쪽 대화의 글인지 안다
  const isSendingFirst = !isStarted && sending.isPending;
  // 저장해 둔 글은 화면을 열 때 한 번만 읽는다
  const [savedDraft] = useState(() => loadSavedDraft(draftKey));
  const [message, setMessage] = useState(
    isAskingRecommend ? addRecommendRequest(savedDraft.message) : savedDraft.message,
  );
  const [title, setTitle] = useState(savedDraft.title);
  const [body, setBody] = useState(savedDraft.body);
  const [bodyMode, setBodyMode] = useState(BodyMode.PREVIEW);
  // 지금 초안을 어느 실행의 답에서 받았나. 저장해 둔 글과 같은 답이면 받은 초안으로 덮지 않는다
  const [draftRunId, setDraftRunId] = useState(savedDraft.runId);
  // 취소했거나 이슈로 맡긴 뒤에는 쓰던 글을 더 저장하지 않는다
  const isSavingStoppedRef = useRef(false);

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

  // 받은 초안 그대로이고 보낼 말도 없으면 지킬 내 글이 없다
  const hasOwnTitle = title !== (received?.draft.title ?? "");
  const hasOwnBody = body !== (received?.draft.body ?? "");
  // 넣어 준 추천 요청 글 그대로는 내가 쓴 글이 아니다. 저장하면 다음 새 대화에 되살아난다
  const ownMessage = message === RECOMMEND_REQUEST ? "" : message;
  const hasOwnText = ownMessage !== "" || hasOwnTitle || hasOwnBody;
  useEffect(() => {
    if (isSavingStoppedRef.current || isSendingFirst) {
      return;
    }
    const ownDraft = { message: ownMessage, title, body, runId: draftRunId };
    saveDraft(draftKey, hasOwnText ? ownDraft : null);
  }, [draftKey, isSendingFirst, hasOwnText, ownMessage, title, body, draftRunId]);

  // 기다리는 동안에는 방금 보낸 말의 실행이므로 따로 세지 않는다
  const unfinishedRun = isWaiting ? null : findUnfinishedDraftRun(runs, threadId);
  const hasUnfinishedRun = unfinishedRun !== null;
  const isBusy = isWaiting || hasUnfinishedRun || isAnsweringDraft(turns, runs, now);
  const canSend = message.trim() !== "" && !isBusy && !sending.isPending;
  const isLoadingThread = isThreadInUrl && threadQuery.isPending;
  const hasMessages = turns.length > 0 || isWaiting || hasUnfinishedRun || lostRuns.length > 0;

  function send(options: PromptOptions) {
    const prompt = message.trim();
    // 이슈 목록은 새 대화의 첫 말에만 붙인다. 뒤 차례에는 엔진이 앞선 대화를 다시 넣어 준다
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
        // 보내지 못하면 쓰던 글을 입력 칸에 되돌려 준다
        onError: () => {
          setSentPrompt(null);
          setMessage(prompt);
        },
      },
    );
  }

  // 저장해 둔 글을 지우고, 이 화면에서는 더 저장하지 않는다.
  // 맡긴 글이 다시 저장되어 다음 새 대화에 되살아나면 같은 이슈를 또 만들 수 있다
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

// 쓰던 글은 지우지 않고 추천 요청 글 아래에 남긴다. 이미 요청 글로 시작하면 그대로 둔다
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
    // 저장한 글이 깨졌으면 빈 글로 시작한다
    return NO_SAVED_DRAFT;
  }
  return isSavedDraft(saved) ? saved : NO_SAVED_DRAFT;
}

// 브라우저에 저장한 글의 모양이 하나라도 다르면 쓰지 않는다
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

// draft 가 null 이면 저장해 둔 글을 지운다
function saveDraft(key: string, draft: SavedDraft | null) {
  saveStoredText(key, draft === null ? "" : JSON.stringify(draft));
}
