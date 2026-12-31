import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { evalPullsOptions } from "@/features/eval/api/eval";

export function useGetEvalPulls(skill: string): UseQueryResult<number[], Error> {
  return useQuery(evalPullsOptions(skill));
}
