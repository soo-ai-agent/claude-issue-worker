import { IssueDraftChat } from "@/features/dashboard/components/new-issue/issue-draft-chat";
import { useIssueDraft } from "@/features/dashboard/hooks/use-issue-draft";

export function IssueDraft() {
  const view = useIssueDraft();
  return (
    <IssueDraftChat
      key={view.threadId}
      threadId={view.threadId}
      isThreadInUrl={view.isThreadInUrl}
      onStarted={view.saveThreadToUrl}
      onOpenThread={view.openThread}
      onStartThread={view.startThread}
    />
  );
}
