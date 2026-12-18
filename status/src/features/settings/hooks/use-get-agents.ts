import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchAgents, setupQueryKeys } from "@/api/setup";

export function useGetAgents(): UseQueryResult<readonly string[], Error> {
  return useQuery({ queryKey: setupQueryKeys.agents, queryFn: fetchAgents });
}
