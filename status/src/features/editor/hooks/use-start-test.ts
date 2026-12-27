import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { startTest, testRunsOptions } from "@/lib/github/tests";

export function useStartTest(): UseMutationResult<void, Error, number> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startTest,
    onSettled: () => queryClient.invalidateQueries({ queryKey: testRunsOptions().queryKey }),
  });
}
