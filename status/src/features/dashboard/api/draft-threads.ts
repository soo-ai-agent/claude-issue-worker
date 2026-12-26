import { queryOptions } from "@tanstack/react-query";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { fetchThreadById, workspaceQueryKeys } from "@/lib/github/workspace";
import type { Thread } from "@/types/thread";

export function draftThreadOptions(threadId: string) {
  return queryOptions({
    queryKey: workspaceQueryKeys.thread(ISSUE_DRAFT_WORKSPACE, threadId),
    queryFn: (): Promise<Thread | null> => fetchThreadById(ISSUE_DRAFT_WORKSPACE, threadId),
  });
}
