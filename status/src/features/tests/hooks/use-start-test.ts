import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { startTest, testRunsOptions } from "@/lib/github/tests";

export function useStartTest(): UseMutationResult<void, Error, number> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  function reloadRuns(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: testRunsOptions().queryKey });
  }

  return useMutation({ mutationFn: startTest, onSettled: reloadRuns });
}
