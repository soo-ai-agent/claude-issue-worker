import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { type McpServers, saveMcpServers, setupQueryKeys } from "@/api/setup";

/** .mcp.json 의 서버 목록을 커밋으로 바꿉니다. 끝나면 다시 읽습니다. */
export function useChangeMcpServers(): UseMutationResult<void, Error, McpServers> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  return useMutation({
    mutationFn: saveMcpServers,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: setupQueryKeys.mcp }),
  });
}
