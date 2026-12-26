import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { type McpServers, mcpServersOptions, saveMcpServers } from "@/lib/github/setup";

export function useChangeMcpServers(): UseMutationResult<void, Error, McpServers> {
  const queryClient: QueryClient = useQueryClient();

  function reloadServers(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: mcpServersOptions().queryKey });
  }

  return useMutation({ mutationFn: saveMcpServers, onSettled: reloadServers });
}
