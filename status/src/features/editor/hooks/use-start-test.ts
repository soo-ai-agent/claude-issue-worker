import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { startTest, testRunsOptions } from "@/lib/github/tests";

export function useStartTest(): UseMutationResult<void, Error, number> {
  const queryClient: QueryClient = useQueryClient();
  return useMutation({
    mutationFn: startTest,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: testRunsOptions().queryKey }),
  });
}
