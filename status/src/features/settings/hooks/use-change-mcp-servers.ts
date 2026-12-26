import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { type McpServers, mcpServersOptions, saveMcpServers } from "@/lib/github/setup";

/** .mcp.json 의 서버 목록을 커밋으로 바꿉니다. 끝나면 다시 읽습니다. */
export function useChangeMcpServers(): UseMutationResult<void, Error, McpServers> {
  const queryClient: QueryClient = useQueryClient();

  // 실패해도 다시 읽는다. 저장하는 사이 누가 고친 값을 보여 주기 위해서다
  function reloadServers(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: mcpServersOptions().queryKey });
  }

  return useMutation({ mutationFn: saveMcpServers, onSettled: reloadServers });
}
