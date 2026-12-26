import type { JSX } from "react";

import { DraftConversation } from "@/features/dashboard/components/new-issue/draft-conversation";
import { DraftEditor } from "@/features/dashboard/components/new-issue/draft-editor";
import { type IssueDraftChatView, useIssueDraftChat } from "@/features/dashboard/hooks/use-issue-draft-chat";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export interface IssueDraftChatProps {
  readonly threadId: string;
  readonly isThreadInUrl: boolean;
  readonly onStarted: () => void;
  readonly onOpenThread: (threadId: string) => void;
  readonly onStartThread: () => void;
}

export function IssueDraftChat({ threadId, isThreadInUrl, onStarted, onOpenThread, onStartThread }: IssueDraftChatProps): JSX.Element {
  const view: IssueDraftChatView = useIssueDraftChat(threadId, isThreadInUrl, onStarted);
  return (
    <div className={styles.layout}>
      <DraftConversation conversation={view.conversation} threadId={threadId} onOpenThread={onOpenThread} onStartThread={onStartThread} />
      <DraftEditor editor={view.editor} />
    </div>
  );
}
