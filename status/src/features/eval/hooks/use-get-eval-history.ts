import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { EvalPoint } from "@/features/eval/types/eval-point";
import { evalHistoryOptions } from "@/features/eval/api/eval";

export function useGetEvalHistory(skill: string): UseQueryResult<EvalPoint[], Error> {
  return useQuery(evalHistoryOptions(skill));
}
