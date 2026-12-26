import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { readDraftThreadId, makeDraftThreadId } from "@/features/dashboard/utils/draft-run";

export interface IssueDraftView {
  readonly threadId: string;
  readonly isSaved: boolean;
  readonly keepThread: () => void;
  readonly openThread: (threadId: string) => void;
  readonly startThread: () => void;
}

export function useIssueDraft(): IssueDraftView {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const [freshId, setFreshId] = useState<string>((): string => makeDraftThreadId(Date.now()));
  const savedId: string | null = readDraftThreadId(searchParams.get("thread"));
  const threadId: string = savedId ?? freshId;

  function keepThread(): void {
    setSearchParams({ thread: threadId }, { replace: true });
  }

  function openThread(id: string): void {
    setSearchParams({ thread: id });
  }

  function startThread(): void {
    setFreshId(makeDraftThreadId(Date.now()));
    setSearchParams({});
  }

  return { threadId: threadId, isSaved: savedId !== null, keepThread: keepThread, openThread: openThread, startThread: startThread };
}
