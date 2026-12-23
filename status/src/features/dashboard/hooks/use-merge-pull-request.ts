import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { issueQueryKeys } from "@/api/issue";
import { type Merge, mergePullRequest } from "@/api/pull-request";

/** PR 을 병합합니다. 끝나면 이슈 화면을 다시 읽습니다. */
export function useMergePullRequest(): UseMutationResult<void, Error, Merge> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  return useMutation({
    mutationFn: mergePullRequest,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: issueQueryKeys.all }),
  });
}
