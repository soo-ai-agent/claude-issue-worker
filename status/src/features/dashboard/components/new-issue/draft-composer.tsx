import type { FormEvent, KeyboardEvent, RefObject } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import type { DraftConversationView } from "@/features/dashboard/types/draft-conversation-view";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export interface DraftComposerProps {
  conversation: DraftConversationView;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onSend: () => void;
}

export function DraftComposer({ conversation, textareaRef, onSend }: DraftComposerProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSend();
  }

  function submitByKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <form className={styles.composer} onSubmit={submit}>
      {conversation.isOldWorkflow ? (
        <p role="alert">
          저장소의 .github/workflows/claude-workspace.yml 이 예전 것이라 mode 입력이 없어요. 엔진
          template 폴더의 새 파일로 바꿔 주세요.
        </p>
      ) : null}
      {conversation.sendError !== null && !conversation.isOldWorkflow ? (
        <QueryErrorNotice error={conversation.sendError} />
      ) : null}
      {conversation.threadError === null ? null : (
        <QueryErrorNotice error={conversation.threadError} />
      )}
      <textarea
        ref={textareaRef}
        rows={2}
        aria-label="Claude 에게 보낼 말"
        value={conversation.message}
        placeholder={
          conversation.turnRows.length === 0
            ? "하고 싶은 일을 적어 주세요"
            : "질문에 답하거나, 초안에서 고칠 점을 적어 주세요"
        }
        onChange={(event) => conversation.changeMessage(event.target.value)}
        onKeyDown={submitByKey}
      />
      <div className={styles.composerFoot}>
        <span className={styles.hint}>
          {conversation.isBusy
            ? "Claude 가 답하는 중이에요. 한 번에 1분쯤 걸려요."
            : "Ctrl+Enter 로 보내기"}
        </span>
        <Button type="submit" data-variant="primary" disabled={!conversation.canSend}>
          보내기
        </Button>
      </div>
    </form>
  );
}
