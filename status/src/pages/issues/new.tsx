import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { ASK_PARAM, ASK_RECOMMEND } from "@/config/paths";
import { DraftChat } from "@/features/dashboard/components/new-issue/draft-chat";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makeDraftThreadId, readDraftThreadId } from "@/features/dashboard/utils/draft-run";
import { makeIssueList } from "@/features/dashboard/utils/issue-draft";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

export function NewIssueRoute() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [newThreadId, setNewThreadId] = useState(() => makeDraftThreadId(Date.now()));
  const urlThreadId = readDraftThreadId(searchParams.get("thread"));
  const threadId = urlThreadId ?? newThreadId;
  // 주소로는 글을 받지 않고 정해 둔 이름만 받는다
  const isAskingRecommend = searchParams.get(ASK_PARAM) === ASK_RECOMMEND;
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();
  let issueList = "";
  if (boardQuery.data !== undefined) {
    issueList = makeIssueList(makeIssueCards(boardQuery.data), personGuides);
  }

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
        isAskingRecommend={isAskingRecommend}
        issueList={issueList}
        onStarted={saveThreadToUrl}
        onOpenThread={openThread}
        onStartThread={startThread}
      />
    </section>
  );
}
