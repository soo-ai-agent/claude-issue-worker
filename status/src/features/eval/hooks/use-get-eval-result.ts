import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalResultOptions } from "@/features/eval/api/eval";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";

export function useGetEvalResult(
  skill: string,
  source: EvalSource | null,
): UseQueryResult<EvalSummary | null, Error> {
  return useQuery(evalResultOptions(skill, source));
}
