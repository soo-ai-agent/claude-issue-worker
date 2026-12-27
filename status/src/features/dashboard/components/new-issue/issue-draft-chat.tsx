import { DraftConversation } from "@/features/dashboard/components/new-issue/draft-conversation";
import { DraftEditor } from "@/features/dashboard/components/new-issue/draft-editor";
import { useIssueDraftChat } from "@/features/dashboard/hooks/use-issue-draft-chat";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export interface IssueDraftChatProps {
  threadId: string;
  isThreadInUrl: boolean;
  onStarted: () => void;
  onOpenThread: (threadId: string) => void;
  onStartThread: () => void;
}

export function IssueDraftChat({
  threadId,
  isThreadInUrl,
  onStarted,
  onOpenThread,
  onStartThread,
}: IssueDraftChatProps) {
  const view = useIssueDraftChat(threadId, isThreadInUrl, onStarted);
  return (
    <div className={styles.layout}>
      <DraftConversation
        conversation={view.conversation}
        threadId={threadId}
        onOpenThread={onOpenThread}
        onStartThread={onStartThread}
      />
      <DraftEditor editor={view.editor} />
    </div>
  );
}
