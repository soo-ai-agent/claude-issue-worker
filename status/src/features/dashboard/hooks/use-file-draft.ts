import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { boardOptions } from "@/lib/github/board";
import { createIssue } from "@/lib/github/issue";
import { markThreadIssue, threadsOptions } from "@/lib/github/workspace";
import type { NewIssue } from "@/types/new-issue";
import type { Issue } from "@/types/github/issue";

export function useFileDraft(threadId: string): UseMutationResult<Issue, Error, NewIssue> {
  const queryClient: QueryClient = useQueryClient();

  // ponytail: 대화에 「이슈로 만듦」을 적지 못해도 이슈는 이미 생겼으니 성공으로 둔다
  async function markDraft(issue: Issue): Promise<void> {
    try {
      await markThreadIssue(ISSUE_DRAFT_WORKSPACE, threadId, issue.number);
    } catch {
      return;
    }
    await queryClient.invalidateQueries({ queryKey: threadsOptions(ISSUE_DRAFT_WORKSPACE).queryKey });
  }

  async function reloadBoard(issue: Issue): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
    void markDraft(issue);
  }

  return useMutation({ mutationFn: createIssue, onSuccess: reloadBoard });
}
