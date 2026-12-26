import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { sendMessage, workspaceRunsOptions } from "@/lib/github/workspace";
import type { Message } from "@/types/message";

export function useSendDraftMessage(): UseMutationResult<void, Error, Message> {
  const queryClient: QueryClient = useQueryClient();
  return useMutation({
    mutationFn: sendMessage,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
}
