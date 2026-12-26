import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalPullsOptions } from "@/features/eval/api/eval";

export function useGetEvalPulls(skill: string): UseQueryResult<readonly number[], Error> {
  return useQuery(evalPullsOptions(skill));
}
