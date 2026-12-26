import { type JSX, type RefObject, useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { ClaudeMessage } from "@/features/dashboard/components/new-issue/claude-message";
import { DraftComposer } from "@/features/dashboard/components/new-issue/draft-composer";
import { PastDrafts } from "@/features/dashboard/components/new-issue/past-drafts";
import { TurnMessages } from "@/features/dashboard/components/new-issue/turn-messages";
import { Typing } from "@/features/dashboard/components/new-issue/typing";
import { UserMessage } from "@/features/dashboard/components/new-issue/user-message";
import type { DraftConversationView } from "@/features/dashboard/types/draft-conversation-view";
import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Turn } from "@/types/turn";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

const NEAR_BOTTOM_PX: number = 80;
const EXAMPLES: readonly string[] = [
  "장바구니에 배송비 넣어 주세요",
  "할인율이 0~100 밖이면 에러 나게 해 주세요",
  "formatPrice 가 소수점 금액을 이상하게 보여 줘요",
];

export interface DraftConversationProps {
  readonly conversation: DraftConversationView;
  readonly threadId: string;
  readonly onOpenThread: (threadId: string) => void;
  readonly onStartThread: () => void;
}

export function DraftConversation({ conversation, threadId, onOpenThread, onStartThread }: DraftConversationProps): JSX.Element {
  const [isAtBottom, setIsAtBottom] = useState<boolean>(true);
  const scrollRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const textareaRef: RefObject<HTMLTextAreaElement | null> = useRef<HTMLTextAreaElement>(null);
  const isAtBottomRef: RefObject<boolean> = useRef<boolean>(true);
  const lastTurn: Turn | null = conversation.turnRows.at(-1)?.turn ?? null;

  useLayoutEffect((): void => {
    const scroller: HTMLDivElement | null = scrollRef.current;
    if (scroller !== null && isAtBottomRef.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [conversation.turnRows.length, lastTurn?.state, lastTurn?.activity, conversation.waitingPrompt, conversation.runsWithoutReply.length]);

  function saveIsAtBottom(): void {
    const scroller: HTMLDivElement | null = scrollRef.current;
    if (scroller === null) {
      return;
    }
    isAtBottomRef.current = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < NEAR_BOTTOM_PX;
    setIsAtBottom(isAtBottomRef.current);
  }

  function scrollToBottom(): void {
    isAtBottomRef.current = true;
    setIsAtBottom(true);
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }

  function send(): void {
    if (conversation.canSend) {
      isAtBottomRef.current = true;
      conversation.send();
    }
  }

  function pickExample(example: string): void {
    conversation.changeMessage(example);
    textareaRef.current?.focus();
  }

  return (
    <section className={styles.panel} aria-label="Claude 와 대화">
      <header className={styles.panelHead}>
        <h3>대화</h3>
        {conversation.isEmpty ? null : <Button onClick={onStartThread}>새 대화 시작</Button>}
      </header>
      <div ref={scrollRef} className={styles.scroll} onScroll={saveIsAtBottom}>
        {conversation.isEmpty
          ? (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>무엇을 맡길까요?</p>
              <div className={styles.examples}>
                {EXAMPLES.map((example: string): JSX.Element => <Button key={example} className={styles.example} onClick={(): void => pickExample(example)}>{example}</Button>)}
              </div>
              <PastDrafts currentThreadId={threadId} onOpenThread={onOpenThread} />
            </div>
          )
          : (
            <ol className={styles.messages} aria-live="polite">
              {conversation.turnRows.map((row: DraftTurnRow): JSX.Element => <TurnMessages key={row.turn.run} row={row} />)}
              {conversation.waitingPrompt === null
                ? null
                : (
                  <>
                    <UserMessage text={conversation.waitingPrompt} at={null} />
                    <ClaudeMessage at={null}><Typing text="Claude 를 깨우는 중이에요. 30초쯤 걸려요." /></ClaudeMessage>
                  </>
                )}
              {conversation.isQueued
                ? <ClaudeMessage at={null}><Typing text="Claude 가 일어나는 중이에요." /></ClaudeMessage>
                : null}
              {conversation.runsWithoutReply.map((run: WorkflowRun): JSX.Element => (
                <ClaudeMessage key={run.id} at={null} tone="danger">
                  실행이 답을 남기지 못하고 끝났어요. 다시 보내 주세요. <a href={run.html_url}>GitHub 에서 보기</a>
                </ClaudeMessage>
              ))}
            </ol>
          )}
      </div>
      {isAtBottom ? null : <Button className={styles.toBottom} onClick={scrollToBottom}>최신 메시지로 ↓</Button>}
      <DraftComposer conversation={conversation} textareaRef={textareaRef} onSend={send} />
    </section>
  );
}
