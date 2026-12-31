import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import { evalResultOptions } from "@/features/eval/api/eval";

export function useGetEvalResult(skill: string, source: EvalSource | null): UseQueryResult<EvalSummary | null, Error> {
  return useQuery(evalResultOptions(skill, source));
}
