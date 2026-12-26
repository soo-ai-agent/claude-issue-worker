import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { boardOptions } from "@/lib/github/board";
import { createIssue } from "@/lib/github/issue";
import { markThreadIssue, threadsOptions } from "@/lib/github/workspace";
import type { NewIssue } from "@/types/new-issue";
import type { Issue } from "@/types/github/issue";

/** 다듬은 초안으로 이슈를 만듭니다. 만들면 보드를 다시 읽고, 초안 대화에 「이슈로 만듦」을 적습니다. */
export function useFileDraft(threadId: string): UseMutationResult<Issue, Error, NewIssue> {
  const queryClient: QueryClient = useQueryClient();

  // ponytail: 초안 대화 탭에 「이슈로 만듦」을 보이려는 기록이라 실패해도 이슈 만들기는 그대로 성공으로 둔다.
  // 역할이 기록을 쓰는 동안에는 화면이 맡기기를 막아 409 로 어긋날 틈을 줄였다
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
