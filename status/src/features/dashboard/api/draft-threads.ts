import { queryOptions } from "@tanstack/react-query";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { fetchThreadById, workspaceQueryKeys } from "@/lib/github/workspace";

export function draftThreadOptions(threadId: string) {
  return queryOptions({
    queryKey: workspaceQueryKeys.thread(ISSUE_DRAFT_WORKSPACE, threadId),
    queryFn: () => fetchThreadById(ISSUE_DRAFT_WORKSPACE, threadId),
  });
}
