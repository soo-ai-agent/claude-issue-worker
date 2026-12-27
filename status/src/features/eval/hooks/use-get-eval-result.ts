import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { evalResultOptions } from "@/features/eval/api/eval";
import type { EvalSource, EvalSummary } from "@/features/eval/types";

export function useGetEvalResult(
  skill: string,
  source: EvalSource | null,
): UseQueryResult<EvalSummary | null, Error> {
  return useQuery(evalResultOptions(skill, source));
}
