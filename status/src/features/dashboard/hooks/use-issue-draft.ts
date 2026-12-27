import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { readDraftThreadId, makeDraftThreadId } from "@/features/dashboard/utils/draft-run";

export interface IssueDraftView {
  readonly threadId: string;
  readonly isThreadInUrl: boolean;
  readonly saveThreadToUrl: () => void;
  readonly openThread: (threadId: string) => void;
  readonly startThread: () => void;
}

export function useIssueDraft(): IssueDraftView {
  const [searchParams, setSearchParams] = useSearchParams();
  const [newThreadId, setNewThreadId] = useState<string>(() => makeDraftThreadId(Date.now()));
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

  return { threadId: threadId, isThreadInUrl: urlThreadId !== null, saveThreadToUrl: saveThreadToUrl, openThread: openThread, startThread: startThread };
}
