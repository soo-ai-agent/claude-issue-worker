// 「새 이슈」 화면. Claude 와 이야기하며 이슈 초안을 만들고, 다 되면 이슈로 맡긴다
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { DraftChat } from "@/features/dashboard/components/new-issue/draft-chat";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makeDraftThreadId, readDraftThreadId } from "@/features/dashboard/utils/draft-run";
import { RECOMMEND_REQUEST, makeIssueList } from "@/features/dashboard/utils/issue-draft";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

export function NewIssueRoute() {
  // 대화의 id 는 주소에 적는다. 예: /issues/new?thread=mjk3x1a2
  const [searchParams, setSearchParams] = useSearchParams();
  // 새 대화의 id 는 첫 말을 보낼 때까지 주소에 적지 않는다
  const [newThreadId, setNewThreadId] = useState(() => makeDraftThreadId(Date.now()));
  const urlThreadId = readDraftThreadId(searchParams.get("thread"));
  const threadId = urlThreadId ?? newThreadId;
  // 추천을 부탁하는 말을 입력 칸에 넣은 채로 여는 주소(RECOMMEND_ISSUE_PATH). 예: /issues/new?ask=recommend
  // 주소로는 글을 받지 않고 정해 둔 이름만 받는다. 열기만 해서는 아무것도 보내지 않는다
  const isAskingRecommend = searchParams.get("ask") === "recommend";
  // 새 대화의 첫 말에 붙여 보낼 이슈 목록. 「지금」 띠가 이미 읽는 것이라 요청이 늘지 않는다
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();
  // 보드를 아직 읽지 못했으면 목록 없이 보낸다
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
        firstMessage={isAskingRecommend ? RECOMMEND_REQUEST : ""}
        issueList={issueList}
        onStarted={saveThreadToUrl}
        onOpenThread={openThread}
        onStartThread={startThread}
      />
    </section>
  );
}
