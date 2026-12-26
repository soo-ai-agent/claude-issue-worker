import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { cancelRun } from "@/lib/github/run";
import { workspaceRunsOptions } from "@/lib/github/workspace";

/** 도는 작업 공간 실행을 취소합니다. 끝나면 실행 목록을 다시 읽습니다. */
export function useStopRun(): UseMutationResult<void, Error, number> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  return useMutation({
    mutationFn: cancelRun,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
}
