import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { draftThreadIdOf, newDraftThreadId } from "@/features/dashboard/utils/draft-run";

export interface IssueDraftView {
  readonly threadId: string;
  // 주소에 있던 대화다. 처음부터 기록을 읽는다
  readonly isSaved: boolean;
  // 첫 말을 보내면 부른다. 지금 대화를 주소에 남긴다
  readonly keepThread: () => void;
  readonly openThread: (threadId: string) => void;
  readonly startThread: () => void;
}

/** 지금 다듬는 초안 대화를 주소의 ?thread= 로 기억합니다. 다른 화면에 갔다 와도, 새로 고쳐도 같은 대화를 이어 가요. */
export function useIssueDraft(): IssueDraftView {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  // 주소에 대화가 없을 때 쓸 새 대화의 id
  const [freshId, setFreshId] = useState<string>((): string => newDraftThreadId(Date.now()));
  const savedId: string | null = draftThreadIdOf(searchParams.get("thread"));
  const threadId: string = savedId ?? freshId;

  function keepThread(): void {
    setSearchParams({ thread: threadId }, { replace: true });
  }

  function openThread(id: string): void {
    setSearchParams({ thread: id });
  }

  function startThread(): void {
    setFreshId(newDraftThreadId(Date.now()));
    setSearchParams({});
  }

  return { threadId: threadId, isSaved: savedId !== null, keepThread: keepThread, openThread: openThread, startThread: startThread };
}
