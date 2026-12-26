import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { type McpServers, mcpServersOptions } from "@/lib/github/setup";

export function useGetMcpServers(): UseQueryResult<McpServers, Error> {
  return useQuery(mcpServersOptions());
}
