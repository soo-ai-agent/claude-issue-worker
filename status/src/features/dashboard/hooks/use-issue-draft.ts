import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { readDraftThreadId, makeDraftThreadId } from "@/features/dashboard/utils/draft-run";

export interface IssueDraftView {
  threadId: string;
  isThreadInUrl: boolean;
  saveThreadToUrl: () => void;
  openThread: (threadId: string) => void;
  startThread: () => void;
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

  return {
    threadId,
    isThreadInUrl: urlThreadId !== null,
    saveThreadToUrl,
    openThread,
    startThread,
  };
}
