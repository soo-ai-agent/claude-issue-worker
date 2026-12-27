import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { agentsOptions } from "@/lib/github/setup";

export function useGetAgents(): UseQueryResult<string[], Error> {
  return useQuery(agentsOptions());
}
