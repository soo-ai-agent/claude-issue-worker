import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { McpServers } from "@/lib/github/setup";
import { mcpServersOptions } from "@/lib/github/setup";

export function useGetMcpServers(): UseQueryResult<McpServers, Error> {
  return useQuery(mcpServersOptions());
}
