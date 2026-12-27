import { useMutation, useQueryClient } from "@tanstack/react-query";

import { boardOptions } from "@/lib/github/board";
import { closeIssue, issueDetailOptions, updateIssue } from "@/lib/github/issue";
import type { Issue } from "@/types/github";

// 이슈를 고치거나 닫고, 그 뒤에 이슈 목록과 그 이슈를 다시 읽는다
export function useChangeIssue() {
  const queryClient = useQueryClient();

  async function reloadIssue(issue: Issue) {
    await queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: issueDetailOptions(issue.number).queryKey });
  }

  const update = useMutation({ mutationFn: updateIssue, onSuccess: reloadIssue });
  const close = useMutation({ mutationFn: closeIssue, onSuccess: reloadIssue });
  return { update, close };
}
