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
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const [newThreadId, setNewThreadId] = useState<string>((): string => makeDraftThreadId(Date.now()));
  const urlThreadId: string | null = readDraftThreadId(searchParams.get("thread"));
  const threadId: string = urlThreadId ?? newThreadId;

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

  return { threadId: threadId, isThreadInUrl: urlThreadId !== null, saveThreadToUrl: saveThreadToUrl, openThread: openThread, startThread: startThread };
}
