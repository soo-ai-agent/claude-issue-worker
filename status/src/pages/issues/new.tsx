import type { Board } from "@/types/board";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";
import { useSearchParams } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { ASK_PARAM, ASK_RECOMMEND } from "@/config/paths";
import { DraftChat } from "@/features/dashboard/components/new-issue/draft-chat";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makeDraftThreadId, readDraftThreadId } from "@/features/dashboard/utils/draft-run";
import { makeIssueList } from "@/features/dashboard/utils/issue-draft";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { PageContainer } from "@/components/layouts/page-container";
import { useGetBoard } from "@/hooks/use-get-board";

export function NewIssueRoute(): JSX.Element {
  return (
    <PageContainer>
      <NewIssueContent />
    </PageContainer>
  );
}

function NewIssueContent(): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams();
  const [newThreadId, setNewThreadId] = useState<string>((): string => makeDraftThreadId(Date.now()));
  const urlThreadId: string | null = readDraftThreadId(searchParams.get("thread"));
  const threadId: string = urlThreadId ?? newThreadId;
  // 주소로는 글을 받지 않고 정해 둔 이름만 받는다
  const isAskingRecommend: boolean = searchParams.get(ASK_PARAM) === ASK_RECOMMEND;
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();
  let issueList: string = "";
  if (boardQuery.data !== undefined) {
    issueList = makeIssueList(makeIssueCards(boardQuery.data), personGuides);
  }

  function saveThreadToUrl(): void {
    setSearchParams({ thread: threadId }, { replace: true });
  }

  function openThread(id: string): void {
    setSearchParams({ thread: id });
  }

  function startThread(): void {
    setNewThreadId(makeDraftThreadId(Date.now()));
    setSearchParams({});
  }

  return (
    <section>
      <PageHeader title="새 이슈" description="하고 싶은 일을 적으면 Claude 가 이슈 초안을 써 줘요." />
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
