import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { boardQueryKeys } from "@/api/board";
import { createIssue } from "@/api/issue";
import type { NewIssue } from "@/types/dashboard";
import type { Issue } from "@/types/github";

/** 이슈를 만듭니다. 만들면 보드를 다시 읽습니다. */
export function useCreateIssue(): UseMutationResult<Issue, Error, NewIssue> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  function reloadBoard(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: boardQueryKeys.board });
  }

  return useMutation({ mutationFn: createIssue, onSuccess: reloadBoard });
}
