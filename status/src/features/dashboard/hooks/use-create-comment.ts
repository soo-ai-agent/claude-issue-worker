import type { Comment } from "@/types/github/comment";
import { useMutation, useQueryClient, type QueryClient, type UseMutationResult } from "@tanstack/react-query";

import { boardOptions } from "@/lib/github/board";
import { createComment, issueDetailOptions } from "@/lib/github/issue";

export function useCreateComment(issueNumber: number): UseMutationResult<Comment, Error, string, unknown> {
  const queryClient: QueryClient = useQueryClient();

  async function reloadIssue(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: issueDetailOptions(issueNumber).queryKey });
  }

  return useMutation({
    mutationFn: (body: string): Promise<Comment> => createComment(issueNumber, body),
    onSuccess: reloadIssue,
  });
}
