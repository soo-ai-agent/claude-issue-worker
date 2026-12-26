import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { boardOptions } from "@/lib/github/board";
import { closeIssue, issueDetailOptions, updateIssue } from "@/lib/github/issue";
import type { IssueChange } from "@/types/issue-change";
import type { Issue } from "@/types/github/issue";

export interface ChangeIssue {
  readonly update: UseMutationResult<Issue, Error, IssueChange>;
  readonly close: UseMutationResult<Issue, Error, number>;
}

/** 이슈를 고치고 닫습니다. 끝나면 보드와 그 이슈를 다시 읽습니다. */
export function useChangeIssue(): ChangeIssue {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  async function reloadIssue(issue: Issue): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: issueDetailOptions(issue.number).queryKey });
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
