import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchMcpServers, type McpServers, setupQueryKeys } from "@/api/setup";

export function useGetMcpServers(): UseQueryResult<McpServers, Error> {
  return useQuery({ queryKey: setupQueryKeys.mcp, queryFn: fetchMcpServers });
}
