import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { sendMessage, workspaceRunsOptions } from "@/lib/github/workspace";
import type { Message } from "@/types/message";

export function useSendDraftMessage(): UseMutationResult<void, Error, Message> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sendMessage,
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
}
