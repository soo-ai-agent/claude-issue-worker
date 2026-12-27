// 「새 이슈」 화면. Claude 와 이야기하며 이슈 초안을 만들고, 다 되면 이슈로 맡긴다
import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { DraftChat } from "@/features/dashboard/components/new-issue/draft-chat";
import { makeDraftThreadId, readDraftThreadId } from "@/features/dashboard/utils/draft-run";

export function NewIssueRoute() {
  // 대화의 id 는 주소에 적는다. 예: /issues/new?thread=mjk3x1a2
  const [searchParams, setSearchParams] = useSearchParams();
  // 새 대화의 id 는 첫 말을 보낼 때까지 주소에 적지 않는다
  const [newThreadId, setNewThreadId] = useState(() => makeDraftThreadId(Date.now()));
  const urlThreadId = readDraftThreadId(searchParams.get("thread"));
  const threadId = urlThreadId ?? newThreadId;

  function saveThreadToUrl() {
    setSearchParams({ thread: threadId }, { replace: true });
  }

  function openThread(id: string) {
    setSearchParams({ thread: id });
  }

  function startThread() {
    setNewThreadId(makeDraftThreadId(Date.now()));
    setSearchParams({});
  }

  return (
    <section>
      <PageHeader
        title="새 이슈"
        description="하고 싶은 일을 적으면 Claude 가 이슈 초안을 써 줘요."
      />
      <DraftChat
        key={threadId}
        threadId={threadId}
        isThreadInUrl={urlThreadId !== null}
        onStarted={saveThreadToUrl}
        onOpenThread={openThread}
        onStartThread={startThread}
      />
    </section>
  );
}
