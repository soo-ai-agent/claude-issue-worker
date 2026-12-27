import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { cancelRun } from "@/lib/github/run";
import { workspaceRunsOptions } from "@/lib/github/workspace";

export function useStopRun(): UseMutationResult<void, Error, number> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelRun,
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
}
