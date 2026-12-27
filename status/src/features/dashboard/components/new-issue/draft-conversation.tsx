import { useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { DraftComposer } from "@/features/dashboard/components/new-issue/draft-composer";
import { DraftMessages } from "@/features/dashboard/components/new-issue/draft-messages";
import { PastDrafts } from "@/features/dashboard/components/new-issue/past-drafts";
import type { DraftConversationView } from "@/features/dashboard/types/draft-conversation-view";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

const NEAR_BOTTOM_PX = 80;
const EXAMPLES = [
  "장바구니에 배송비 넣어 주세요",
  "할인율이 0~100 밖이면 에러 나게 해 주세요",
  "formatPrice 가 소수점 금액을 이상하게 보여 줘요",
];

export interface DraftConversationProps {
  conversation: DraftConversationView;
  threadId: string;
  onOpenThread: (threadId: string) => void;
  onStartThread: () => void;
}

export function DraftConversation({
  conversation,
  threadId,
  onOpenThread,
  onStartThread,
}: DraftConversationProps) {
  const [isAtBottom, setIsAtBottom] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isAtBottomRef = useRef(true);
  const lastTurn = conversation.turnRows.at(-1)?.turn ?? null;

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (scroller !== null && isAtBottomRef.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [
    conversation.turnRows.length,
    lastTurn?.state,
    lastTurn?.activity,
    conversation.waitingPrompt,
    conversation.runsWithoutReply.length,
  ]);

  function saveIsAtBottom() {
    const scroller = scrollRef.current;
    if (scroller === null) {
      return;
    }
    isAtBottomRef.current =
      scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < NEAR_BOTTOM_PX;
    setIsAtBottom(isAtBottomRef.current);
  }

  function scrollToBottom() {
    isAtBottomRef.current = true;
    setIsAtBottom(true);
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }

  function send() {
    if (conversation.canSend) {
      isAtBottomRef.current = true;
      conversation.send();
    }
  }

  function pickExample(example: string) {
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
        {conversation.isEmpty ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>무엇을 맡길까요?</p>
            <div className={styles.examples}>
              {EXAMPLES.map((example) => (
                <Button
                  key={example}
                  className={styles.example}
                  onClick={() => pickExample(example)}
                >
                  {example}
                </Button>
              ))}
            </div>
            <PastDrafts currentThreadId={threadId} onOpenThread={onOpenThread} />
          </div>
        ) : (
          <DraftMessages conversation={conversation} />
        )}
      </div>
      {isAtBottom ? null : (
        <Button className={styles.toBottom} onClick={scrollToBottom}>
          최신 메시지로 ↓
        </Button>
      )}
      <DraftComposer conversation={conversation} textareaRef={textareaRef} onSend={send} />
    </section>
  );
}
