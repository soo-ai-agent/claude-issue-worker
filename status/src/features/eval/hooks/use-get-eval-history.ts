import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalHistoryOptions } from "@/features/eval/api/eval";
import type { EvalPoint } from "@/features/eval/types/eval-point";

export function useGetEvalHistory(skill: string): UseQueryResult<readonly EvalPoint[], Error> {
  return useQuery(evalHistoryOptions(skill));
}
