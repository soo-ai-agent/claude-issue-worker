import type { JSX } from "react";

import { IssueDraftChat } from "@/features/dashboard/components/new-issue/issue-draft-chat";
import { type IssueDraftView, useIssueDraft } from "@/features/dashboard/hooks/use-issue-draft";

export function IssueDraft(): JSX.Element {
  const view: IssueDraftView = useIssueDraft();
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
