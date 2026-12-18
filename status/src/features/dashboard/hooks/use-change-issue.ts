import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { boardQueryKeys } from "@/api/board";
import { closeIssue, issueQueryKeys, updateIssue } from "@/api/issue";
import type { IssueChange } from "@/types/dashboard";
import type { Issue } from "@/types/github";

export interface ChangeIssue {
  update: UseMutationResult<Issue, Error, IssueChange>;
  close: UseMutationResult<Issue, Error, number>;
}

/** 이슈를 고치고 닫습니다. 끝나면 보드와 그 이슈를 다시 읽습니다. */
export function useChangeIssue(): ChangeIssue {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  async function reloadIssue(issue: Issue): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: boardQueryKeys.board });
    await queryClient.invalidateQueries({ queryKey: issueQueryKeys.detail(issue.number) });
  }

  const update: UseMutationResult<Issue, Error, IssueChange> = useMutation({
    mutationFn: updateIssue,
    onSuccess: reloadIssue,
  });
  const close: UseMutationResult<Issue, Error, number> = useMutation({
    mutationFn: closeIssue,
    onSuccess: reloadIssue,
  });
  return { update: update, close: close };
}
