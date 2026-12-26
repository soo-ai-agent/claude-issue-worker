import type { JSX } from "react";

import { DraftConversation } from "@/features/dashboard/components/new-issue/draft-conversation";
import { DraftEditor } from "@/features/dashboard/components/new-issue/draft-editor";
import { type IssueDraftChatView, useIssueDraftChat } from "@/features/dashboard/hooks/use-issue-draft-chat";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export interface IssueDraftChatProps {
  readonly threadId: string;
  // 주소에 있던 대화면 처음부터 기록을 읽는다
  readonly isSaved: boolean;
  readonly onStarted: () => void;
  readonly onOpenThread: (threadId: string) => void;
  readonly onStartThread: () => void;
}

/** 왼쪽에 Claude 와의 대화, 오른쪽에 이슈 초안을 둡니다. 보낼 말에 초안을 함께 싣고 답이 초안을 고치므로 상태를 여기서 함께 가져요. */
export function IssueDraftChat({ threadId, isSaved, onStarted, onOpenThread, onStartThread }: IssueDraftChatProps): JSX.Element {
  const view: IssueDraftChatView = useIssueDraftChat(threadId, isSaved, onStarted);
  return (
    <div className={styles.layout}>
      <DraftConversation conversation={view.conversation} threadId={threadId} onOpenThread={onOpenThread} onStartThread={onStartThread} />
      <DraftEditor editor={view.editor} />
    </div>
  );
}
