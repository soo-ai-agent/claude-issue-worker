import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { ClaudeMessage } from "@/features/dashboard/components/new-issue/claude-message";
import { Typing } from "@/features/dashboard/components/new-issue/typing";
import { UserMessage } from "@/features/dashboard/components/new-issue/user-message";
import { type TurnMessagesView, useTurnMessages } from "@/features/dashboard/hooks/use-turn-messages";
import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import { TurnState } from "@/types/turn-state";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

function ClaudeAnswer({ row, view }: { readonly row: DraftTurnRow; readonly view: TurnMessagesView }): JSX.Element {
  if (row.isStopped) {
    return <ClaudeMessage at={null} tone="danger">실행이 중간에 멈췄어요. 다시 보내 주세요.</ClaudeMessage>;
  }
  if (view.isRunning) {
    return (
      <ClaudeMessage at={null}>
        <Typing text="코드를 읽는 중이에요" />
        {view.lastActivity === "" ? null : <code className={styles.activity}>{view.lastActivity}</code>}
        <a className={styles.liveLog} href={view.liveLogUrl} target="_blank" rel="noopener noreferrer">
          실시간 로그 보기(새 탭)
        </a>
      </ClaudeMessage>
    );
  }
  return (
    <ClaudeMessage at={row.turn.at} tone={row.turn.state === TurnState.DONE ? undefined : "danger"}>
      {view.reply === "" ? null : <MarkdownView text={view.reply} compact />}
      {view.hasDraft ? <span className={styles.draftChip}>오른쪽 초안을 고쳤어요</span> : null}
    </ClaudeMessage>
  );
}

export function TurnMessages({ row }: { readonly row: DraftTurnRow }): JSX.Element {
  const view: TurnMessagesView = useTurnMessages(row);
  return (
    <>
      <UserMessage text={view.prompt} at={row.turn.at} />
      <ClaudeAnswer row={row} view={view} />
    </>
  );
}
