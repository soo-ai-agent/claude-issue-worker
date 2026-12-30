// 왼쪽 칸. 주고받은 말을 위에, 보낼 말을 적는 칸을 아래에 둔다
import { type FormEvent, type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { DraftMessages } from "@/features/dashboard/components/new-issue/draft-messages";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { PastDrafts } from "@/features/dashboard/components/new-issue/past-drafts";
import type { DraftTurnRow } from "@/features/dashboard/types";
import { RECOMMEND_REQUEST } from "@/features/dashboard/utils/issue-draft";
import { EngineMissingNotice } from "@/features/settings/components/engine-missing-notice";
import { ApiError } from "@/lib/api-error";
import { isNotFound } from "@/lib/error-message";
import type { WorkflowRun } from "@/types/github";

// 맨 아래에서 이만큼 안에 있으면 맨 아래를 보고 있는 것으로 친다
const NEAR_BOTTOM_PX = 80;

interface DraftConversationProps {
  threadId: string;
  turnRows: DraftTurnRow[];
  waitingPrompt: string | null;
  isQueued: boolean;
  lostRuns: WorkflowRun[];
  isEmpty: boolean;
  isBusy: boolean;
  message: string;
  onChangeMessage: (message: string) => void;
  onAskRecommend: () => void;
  canSend: boolean;
  onSend: () => void;
  sendError: Error | null;
  threadError: Error | null;
  onOpenThread: (threadId: string) => void;
  onStartThread: () => void;
}

export function DraftConversation(props: DraftConversationProps) {
  const { turnRows, waitingPrompt, lostRuns, isEmpty } = props;
  const [isAtBottom, setIsAtBottom] = useState(true);
  // 화면을 그린 직후에 봐야 해서 같은 값을 ref 에도 둔다
  const isAtBottomRef = useRef(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastTurn = turnRows.at(-1)?.turn;

  // 맨 아래를 보고 있었으면 새 말이 올 때 따라 내려간다
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (scroller !== null && isAtBottomRef.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [turnRows.length, lastTurn?.state, lastTurn?.activity, waitingPrompt, lostRuns.length]);

  function saveIsAtBottom() {
    const scroller = scrollRef.current;
    if (scroller === null) {
      return;
    }
    const hiddenBelow = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    isAtBottomRef.current = hiddenBelow < NEAR_BOTTOM_PX;
    setIsAtBottom(isAtBottomRef.current);
  }

  function scrollToBottom() {
    isAtBottomRef.current = true;
    setIsAtBottom(true);
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }

  function send() {
    if (props.canSend) {
      // 위를 보고 있었어도 방금 보낸 말로 내려간다
      isAtBottomRef.current = true;
      props.onSend();
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send();
  }

  function submitByKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.currentTarget.form?.requestSubmit();
    }
  }

  // 요청 글을 입력 칸에 넣기만 하고 보내지 않는다
  function fillRecommendRequest() {
    props.onAskRecommend();
    textareaRef.current?.focus();
  }
  // 요청 글이 이미 들어 있으면 추천 칩이 할 일이 없다. 다음 행동은 「보내기」다
  const hasRecommendRequest = props.message.trim().startsWith(RECOMMEND_REQUEST);

  return (
    <section className={styles.panel} aria-label="Claude 와 대화">
      <header className={styles.panelHead}>
        <h3>대화</h3>
        {!isEmpty && <Button onClick={props.onStartThread}>새 대화 시작</Button>}
      </header>
      <div ref={scrollRef} className={styles.scroll} onScroll={saveIsAtBottom}>
        {isEmpty ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>무엇을 맡길까요?</p>
            {!hasRecommendRequest && (
              <Button className={styles.recommend} onClick={fillRecommendRequest}>
                무엇을 개발하면 좋을지 추천받기
              </Button>
            )}
            <p>
              보내면 Claude 가 코드와 이슈를 읽고 추천해요. 하나를 골라 초안을 받고 이슈로 맡겨요.
            </p>
            <PastDrafts currentThreadId={props.threadId} onOpenThread={props.onOpenThread} />
          </div>
        ) : (
          <DraftMessages
            turnRows={turnRows}
            waitingPrompt={waitingPrompt}
            isQueued={props.isQueued}
            lostRuns={lostRuns}
          />
        )}
      </div>
      {!isAtBottom && (
        <Button className={styles.toBottom} onClick={scrollToBottom}>
          최신 메시지로 ↓
        </Button>
      )}
      <form className={styles.composer} onSubmit={submit}>
        {props.sendError !== null && <SendError error={props.sendError} />}
        {props.threadError !== null && <QueryErrorNotice error={props.threadError} />}
        <textarea
          ref={textareaRef}
          rows={2}
          // 추천 주소로 열면 Ctrl+Enter 로 바로 보낼 수 있게 한다. 열 때 한 번만 본다
          autoFocus={hasRecommendRequest}
          aria-label="Claude 에게 보낼 말"
          value={props.message}
          placeholder={
            turnRows.length === 0
              ? "하고 싶은 일을 적어 주세요"
              : "질문에 답하거나, 초안에서 고칠 점을 적어 주세요"
          }
          onChange={(event) => props.onChangeMessage(event.target.value)}
          onKeyDown={submitByKey}
        />
        <div className={styles.composerFoot}>
          <span className={styles.hint}>
            {props.isBusy
              ? "Claude 가 답하는 중이에요. 한 번에 몇 분 걸려요."
              : "Ctrl+Enter 로 보내기"}
          </span>
          <Button type="submit" data-variant="primary" disabled={!props.canSend}>
            보내기
          </Button>
        </div>
      </form>
    </section>
  );
}

function SendError({ error }: { error: Error }) {
  // 대화를 돌리는 파일이 없는 저장소에 보내면 GitHub 은 404 로 답한다
  if (isNotFound(error)) {
    return (
      <EngineMissingNotice>
        새 이슈의 대화는 「대화로 작업」 자동화로 돌아요. 그동안 「이슈 초안」 칸에 직접 써서 맡길
        수 있어요.
      </EngineMissingNotice>
    );
  }
  // 예전 호출 워크플로에는 mode 입력이 없어 GitHub 이 422 로 거절한다
  const isOldWorkflow =
    error instanceof ApiError && error.status === 422 && error.reason.includes("Unexpected inputs");
  if (!isOldWorkflow) {
    return <QueryErrorNotice error={error} />;
  }
  return (
    <p role="alert">
      저장소의 .github/workflows/claude-workspace.yml 이 예전 것이라 mode 입력이 없어요. 엔진
      template 폴더의 새 파일로 바꿔 주세요.
    </p>
  );
}
