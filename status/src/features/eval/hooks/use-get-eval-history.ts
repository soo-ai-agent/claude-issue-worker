import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalQueryKeys, fetchEvalHistory } from "@/api/eval";
import type { EvalPoint } from "@/features/eval/types/eval";

export function useGetEvalHistory(skill: string): UseQueryResult<readonly EvalPoint[], Error> {
  return useQuery({
    queryKey: evalQueryKeys.history(skill),
    queryFn: (): Promise<readonly EvalPoint[]> => fetchEvalHistory(skill),
  });
}
