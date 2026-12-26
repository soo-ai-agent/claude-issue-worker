import { queryOptions } from "@tanstack/react-query";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { fetchThreadById, workspaceQueryKeys } from "@/lib/github/workspace";
import type { Thread } from "@/types/thread";

/** 초안 대화 하나 조회의 옵션입니다. 역할이 아직 기록을 남기지 않았으면 null 이에요. 읽는 주기는 답하는 중인지에 따라 조회 hook 이 정해요. */
export function draftThreadOptions(threadId: string) {
  return queryOptions({
    queryKey: workspaceQueryKeys.thread(ISSUE_DRAFT_WORKSPACE, threadId),
    queryFn: (): Promise<Thread | null> => fetchThreadById(ISSUE_DRAFT_WORKSPACE, threadId),
  });
}
