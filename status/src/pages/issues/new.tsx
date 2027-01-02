import type { Board } from "@/types/shared";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";
import { useSearchParams, type SetURLSearchParams } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { DraftChat } from "@/features/dashboard/components/new-issue/draft-chat";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makeDraftThreadId, readDraftThreadId } from "@/features/dashboard/utils/draft-run";
import { makeIssueList } from "@/features/dashboard/utils/issue-draft";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

export function NewIssueRoute(): JSX.Element {
  const [searchParams, setSearchParams]: [URLSearchParams, SetURLSearchParams] = useSearchParams();
  const [newThreadId, setNewThreadId] = useState<string>((): string => makeDraftThreadId(Date.now()));
  const urlThreadId: string = readDraftThreadId(searchParams.get("thread") ?? "");
  const isThreadInUrl: boolean = urlThreadId !== "";
  const threadId: string = isThreadInUrl ? urlThreadId : newThreadId;
  // 보안: 주소에 적힌 글이 요청에 들어가지 않게 정해 둔 이름만 받는다
  const isAskingRecommend: boolean = searchParams.get("ask") === "recommend";
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();
  const issueList: string = boardQuery.data === undefined ? "" : makeIssueList(makeIssueCards(boardQuery.data), personGuides);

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
        isThreadInUrl={isThreadInUrl}
        isAskingRecommend={isAskingRecommend}
        issueList={issueList}
        onStarted={saveThreadToUrl}
        onOpenThread={openThread}
        onStartThread={startThread}
      />
    </section>
  );
}
