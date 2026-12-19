import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalQueryKeys, fetchEvalPulls } from "@/api/eval";

export function useGetEvalPulls(skill: string): UseQueryResult<readonly number[], Error> {
  return useQuery({
    queryKey: evalQueryKeys.pulls(skill),
    queryFn: (): Promise<readonly number[]> => fetchEvalPulls(skill),
  });
}
