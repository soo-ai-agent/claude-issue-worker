import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { sendMessage, workspaceRunsOptions } from "@/lib/github/workspace";
import type { Message } from "@/types/message";

/** 작업 공간 워크플로를 띄워 요청을 보냅니다. 끝나면 실행 목록을 다시 읽어 보내기를 막습니다. */
export function useSendMessage(): UseMutationResult<void, Error, Message> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  return useMutation({
    mutationFn: sendMessage,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
}
