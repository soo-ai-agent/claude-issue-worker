import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalQueryKeys, fetchEvalLatest } from "@/api/eval";
import type { EvalSummary } from "@/features/eval/types/eval";

export function useGetEvalLatest(skill: string): UseQueryResult<EvalSummary | null, Error> {
  return useQuery({
    queryKey: evalQueryKeys.latest(skill),
    queryFn: (): Promise<EvalSummary | null> => fetchEvalLatest(skill),
  });
}
