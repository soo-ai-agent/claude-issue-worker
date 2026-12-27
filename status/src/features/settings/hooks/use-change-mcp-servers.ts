import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { type McpServers, mcpServersOptions, saveMcpServers } from "@/lib/github/setup";

export function useChangeMcpServers(): UseMutationResult<void, Error, McpServers> {
  const queryClient = useQueryClient();

  function reloadServers() {
    return queryClient.invalidateQueries({ queryKey: mcpServersOptions().queryKey });
  }

  return useMutation({ mutationFn: saveMcpServers, onSettled: reloadServers });
}
