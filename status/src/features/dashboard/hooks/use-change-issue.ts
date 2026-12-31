import { useMutation, useQueryClient, type QueryClient, type UseMutationResult } from "@tanstack/react-query";

import { boardOptions } from "@/lib/github/board";
import { closeIssue, issueDetailOptions, updateIssue, type IssueChange } from "@/lib/github/issue";
import type { Issue } from "@/types/github/issue";

export function useChangeIssue() {
  const queryClient: QueryClient = useQueryClient();

  async function reloadIssue(issue: Issue): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: issueDetailOptions(issue.number).queryKey });
  }

  const update: UseMutationResult<Issue, Error, IssueChange> = useMutation({ mutationFn: updateIssue, onSuccess: reloadIssue });
  const close: UseMutationResult<Issue, Error, number> = useMutation({ mutationFn: closeIssue, onSuccess: reloadIssue });
  return { update, close };
}
