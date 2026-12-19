import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { boardQueryKeys } from "@/api/board";
import { createComment, issueQueryKeys } from "@/api/issue";
import type { Comment } from "@/types/github";

/** 이슈에 코멘트를 남깁니다. 끝나면 보드와 그 이슈를 다시 읽습니다. */
export function useCreateComment(issueNumber: number): UseMutationResult<Comment, Error, string> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  async function reloadIssue(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: boardQueryKeys.board });
    await queryClient.invalidateQueries({ queryKey: issueQueryKeys.detail(issueNumber) });
  }

  return useMutation({
    mutationFn: (body: string): Promise<Comment> => createComment(issueNumber, body),
    onSuccess: reloadIssue,
  });
}
