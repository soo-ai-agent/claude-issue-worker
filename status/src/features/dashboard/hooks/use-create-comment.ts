import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { boardOptions } from "@/lib/github/board";
import { createComment, issueDetailOptions } from "@/lib/github/issue";
import type { Comment } from "@/types/github/comment";

export function useCreateComment(issueNumber: number): UseMutationResult<Comment, Error, string> {
  const queryClient = useQueryClient();

  async function reloadIssue() {
    await queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: issueDetailOptions(issueNumber).queryKey });
  }

  return useMutation({
    mutationFn: (body: string): Promise<Comment> => createComment(issueNumber, body),
    onSuccess: reloadIssue,
  });
}
