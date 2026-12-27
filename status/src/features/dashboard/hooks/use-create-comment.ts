import { useMutation, useQueryClient } from "@tanstack/react-query";

import { boardOptions } from "@/lib/github/board";
import { createComment, issueDetailOptions } from "@/lib/github/issue";

// 이슈에 코멘트를 남기고, 남긴 뒤 이슈 목록과 그 이슈를 다시 읽는다
export function useCreateComment(issueNumber: number) {
  const queryClient = useQueryClient();

  async function reloadIssue() {
    await queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: issueDetailOptions(issueNumber).queryKey });
  }

  return useMutation({
    mutationFn: (body: string) => createComment(issueNumber, body),
    onSuccess: reloadIssue,
  });
}
