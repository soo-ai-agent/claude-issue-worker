import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { startTest, testQueryKeys } from "@/api/tests";

/** PR 을 테스트하게 claude-test 를 띄웁니다. 실행이 목록에 생기기까지 몇 초 걸려요. */
export function useStartTest(): UseMutationResult<void, Error, number> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startTest,
    onSettled: () => queryClient.invalidateQueries({ queryKey: testQueryKeys.runs }),
  });
}
