import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { sendMessage, workspaceRunsOptions } from "@/lib/github/workspace";
import type { Message } from "@/types/message";

/** 초안을 다듬는 말을 보냅니다. 끝나면 실행 목록을 다시 읽어 보내기를 막습니다. */
export function useSendDraftMessage(): UseMutationResult<void, Error, Message> {
  const queryClient: QueryClient = useQueryClient();
  return useMutation({
    mutationFn: sendMessage,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
}
