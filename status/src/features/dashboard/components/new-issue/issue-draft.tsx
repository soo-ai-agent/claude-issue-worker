import type { JSX } from "react";

import { IssueDraftChat } from "@/features/dashboard/components/new-issue/issue-draft-chat";
import { type IssueDraftView, useIssueDraft } from "@/features/dashboard/hooks/use-issue-draft";

/** 새 이슈의 초안을 Claude 와 다듬는 자리입니다. 대화가 바뀌면 key 로 화면 상태를 통째로 새로 만들어요. */
export function IssueDraft(): JSX.Element {
  const view: IssueDraftView = useIssueDraft();
  return (
    <IssueDraftChat
      key={view.threadId}
      threadId={view.threadId}
      isSaved={view.isSaved}
      onStarted={view.keepThread}
      onOpenThread={view.openThread}
      onStartThread={view.startThread}
    />
  );
}
