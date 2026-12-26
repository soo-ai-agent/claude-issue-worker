import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { startTest, testRunsOptions } from "@/lib/github/tests";

/** PR 을 테스트하게 claude-test 를 띄웁니다. 실행이 목록에 생기기까지 몇 초 걸려요. */
export function useStartTest(): UseMutationResult<void, Error, number> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  function reloadRuns(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: testRunsOptions().queryKey });
  }

  return useMutation({ mutationFn: startTest, onSettled: reloadRuns });
}
