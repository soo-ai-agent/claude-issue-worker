import type { JSX } from "react";

import { ClaudeMessage } from "@/features/dashboard/components/new-issue/claude-message";
import { TurnMessages } from "@/features/dashboard/components/new-issue/turn-messages";
import { Typing } from "@/features/dashboard/components/new-issue/typing";
import { UserMessage } from "@/features/dashboard/components/new-issue/user-message";
import type { DraftConversationView } from "@/features/dashboard/types/draft-conversation-view";
import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import type { WorkflowRun } from "@/types/github/workflow-run";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export function DraftMessages({ conversation }: { readonly conversation: DraftConversationView }): JSX.Element {
  return (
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
  );
}
